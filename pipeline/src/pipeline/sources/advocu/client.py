import functools
import itertools
import logging
import time
from collections.abc import Callable, Iterator
from types import TracebackType
from typing import Any, cast

import httpx
from pydantic import ValidationError

from ...settings import Settings
from .model import Member

REQUEST_TIMEOUT_SECONDS = 30.0
MAX_RETRIES = 3
BACKOFF_BASE_SECONDS = 1.0

logger = logging.getLogger(__name__)


def retry_on_transient(
    max_retries: int = MAX_RETRIES,
    base: float = BACKOFF_BASE_SECONDS,
) -> Callable[[Callable[..., httpx.Response]], Callable[..., httpx.Response]]:
    """Decorate an ``httpx`` GET to retry transport errors, 429, and 5xx with exponential backoff.

    Honours ``Retry-After`` on 429 responses. On the final attempt, returns
    the response as-is (caller still gets to inspect ``status_code`` / call
    ``raise_for_status``). Transport errors on the final attempt propagate.
    """

    def deco(fn: Callable[..., httpx.Response]) -> Callable[..., httpx.Response]:
        @functools.wraps(fn)
        def wrapper(*args: Any, **kwargs: Any) -> httpx.Response:
            for attempt in range(1, max_retries + 1):
                delay = base * (2 ** (attempt - 1))
                try:
                    response = fn(*args, **kwargs)
                except httpx.HTTPError:
                    if attempt == max_retries:
                        raise
                    time.sleep(delay)
                    continue

                if attempt < max_retries and response.status_code == 429:
                    sleep_for = _parse_retry_after(response, default=delay)
                    logger.warning(
                        "429 rate limited — sleeping %.2fs (attempt %d)", sleep_for, attempt
                    )
                    time.sleep(sleep_for)
                    continue
                if attempt < max_retries and 500 <= response.status_code < 600:
                    logger.warning("%d server error (attempt %d)", response.status_code, attempt)
                    time.sleep(delay)
                    continue

                return response

            raise RuntimeError("unreachable")  # loop always returns or raises

        return wrapper

    return deco


def _parse_retry_after(response: httpx.Response, default: float) -> float:
    raw = response.headers.get("Retry-After")
    if not raw:
        return default
    try:
        return float(raw)
    except ValueError:
        return default


class AdvocuClient:
    """Adapter for Advocu's Ambassador API. Use as a context manager.

    Documented swap point for the 2027 Advocu replacement — replacements
    need only honour ``member_profiles`` and the context manager protocol.
    """

    def __init__(self, settings: Settings) -> None:
        self._token_url = settings.advocu_token_url
        self._client_id = settings.advocu_client_id
        self._client_secret = settings.advocu_client_secret
        self._base_url = settings.advocu_base_url
        self._page_size = settings.advocu_page_size
        self._client: httpx.Client | None = None

    def __enter__(self) -> AdvocuClient:
        token = self._fetch_access_token()
        self._client = httpx.Client(
            base_url=self._base_url,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: TracebackType | None,
    ) -> None:
        if self._client is not None:
            self._client.close()
            self._client = None

    @property
    def member_profiles(self) -> Iterator[Member]:
        """Iterate members from ``/member-profiles`` with ``avatar`` enriched from ``/users``.

        Members whose payload fails validation are logged and skipped.
        ``/member-profiles`` raises on retry exhaustion; ``/users`` failures
        are swallowed (avatars are optional enrichment — see ``_avatar_map``).
        """
        avatars = self._avatar_map()
        for raw in self._paginate("/member-profiles"):
            try:
                member = Member.model_validate(raw)
            except ValidationError as exc:
                logger.warning(
                    "skipping member userId=%s — validation failed: %s",
                    raw.get("userId", "<unknown>"),
                    exc.errors(),
                )
                continue
            member.avatar = avatars.get(member.userId)
            yield member

    def _avatar_map(self) -> dict[str, str]:
        """Return ``{userId: avatar}`` from ``/users``, degrading to ``{}`` on failure.

        ``/users`` feeds optional enrichment; surfacing failures would
        mass-delete ambassadors via the orchestrator's prune step on every
        transient outage. ``/member-profiles`` keeps default raise semantics.
        """
        try:
            avatars = {
                user["userId"]: user["avatar"]
                for user in self._paginate("/users")
                if user.get("userId") and user.get("avatar")
            }
        except httpx.HTTPError as exc:
            logger.warning("/users failed (%s) — continuing without avatars", exc)
            return {}
        logger.info("loaded %d avatars from /users", len(avatars))
        return avatars

    def _paginate(self, path: str) -> Iterator[dict[str, Any]]:
        for page in itertools.count():
            payload = self._get_json(path, params={"page": page, "size": self._page_size})
            content = payload.get("content") or []
            if not content:
                logger.info("%s page %d empty — pagination complete", path, page)
                return
            yield from content

    def _fetch_access_token(self) -> str:
        """One token per ``with`` block (~5 min lifetime). Bad credentials are fatal."""
        with httpx.Client(timeout=REQUEST_TIMEOUT_SECONDS) as client:
            response = client.post(
                self._token_url,
                data={
                    "grant_type": "client_credentials",
                    "client_id": self._client_id,
                    "client_secret": self._client_secret,
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
        response.raise_for_status()
        payload = response.json()
        logger.info("obtained advocu access token (expires in %ss)", payload.get("expires_in", "?"))

        token = payload.get("access_token")
        if not token:
            raise RuntimeError(f"OAuth response missing access_token: {payload}")
        return cast(str, token)

    def _reauth(self) -> None:
        """Fetch a fresh access token and swap it into the live client's headers.

        Called when Advocu answers 401 — typically the per-run token (~5 min
        lifetime) expired mid-pagination on a slow run.
        """
        assert self._client is not None
        token = self._fetch_access_token()
        self._client.headers["Authorization"] = f"Bearer {token}"

    @retry_on_transient()
    def _get(self, path: str, params: dict[str, Any]) -> httpx.Response:
        assert self._client is not None  # entered via __enter__
        return self._client.get(path, params=params)

    def _get_json(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
        response = self._get(path, params=params)
        if response.status_code == 401:
            logger.warning("401 from %s — refreshing access token and retrying", path)
            self._reauth()
            response = self._get(path, params=params)
        response.raise_for_status()
        return cast(dict[str, Any], response.json())

def iter_member_profiles(settings: Settings) -> Iterator[Member]:
    """Yield Advocu members with avatar enriched, paginated.

    Thin shim over ``AdvocuClient.member_profiles`` that owns the context
    manager so callers don't have to.
    """
    with AdvocuClient(settings) as advocu:
        yield from advocu.member_profiles
