import logging
from datetime import UTC, datetime
from urllib.parse import parse_qsl, urlencode, urlparse

from bs4 import BeautifulSoup

from .models.ambassador import Ambassador, Location, Social
from .sources.advocu import Member

logger = logging.getLogger(__name__)

TRACKING_PARAM_PREFIXES = ("utm_",)
TRACKING_PARAM_EXACT = {"ref", "fbclid", "gclid", "mc_cid", "mc_eid"}


def clean_member(member: Member) -> Ambassador | None:
    """Transform an Advocu ``Member`` into an ``Ambassador`` document.

    Returns ``None`` and logs when the member is already offboarded, has not
    opted in to the map (no ``Ambassador Map`` tag), or has an empty name
    (orchestrator will hard-delete those). Structural validation (required
    fields) happens upstream in ``AdvocuClient`` — by the time a ``Member``
    reaches here, it is well-formed.
    """
    if member.is_offboarded:
        logger.debug("skipping offboarded member userId=%s", member.userId)
        return None

    if not member.has_map_opt_in:
        logger.debug("skipping member without map opt-in userId=%s", member.userId)
        return None

    data = member.data
    name = f"{data.firstName} {data.lastName}".strip()
    if not name:
        logger.warning("skipping member userId=%s — empty name", member.userId)
        return None

    avatar = _normalise_url(member.avatar)
    if avatar:
        avatar = avatar.replace("=s96-c", "=s500")

    return Ambassador(
        id=member.userId,
        name=name,
        photo_url=avatar,
        bio=_extract_bio(data.bio_plain_text, data.bio),
        location=Location(
            city=data.city,
            state=_clean_str(data.cityState),
            country=data.country,
            coordinates=None,
        ),
        expertise=_dedupe_preserve_order(data.technicalSkills),
        social=Social(
            linkedin=_normalise_url(data.socials.linkedin),
            twitter=_normalise_url(data.socials.twitter),
            github=_normalise_url(data.socials.github),
        ),
        last_synced=datetime.now(UTC),
        is_active=True,
    )


def _clean_str(value: str | None) -> str | None:
    return value.strip() or None if value else None


def _extract_bio(plain: str | None, html: str | None) -> str:
    if plain:
        return plain.strip()
    if html:
        return BeautifulSoup(html, "html.parser").get_text(" ", strip=True)
    return ""


def _normalise_url(url: str | None) -> str | None:
    candidate = (url or "").strip()
    if not candidate:
        return None

    if "://" not in candidate:
        candidate = f"https://{candidate.lstrip('/')}"
    try:
        parsed = urlparse(candidate)
    except ValueError:
        return None

    if not parsed.netloc:
        return None

    scheme = "https" if parsed.scheme.lower() in {"http", "https", ""} else parsed.scheme.lower()
    if scheme not in {"http", "https", ""}:
        return None

    clean_query = urlencode([
        (k, v) for k, v in parse_qsl(parsed.query, keep_blank_values=True)
        if not _is_tracking_param(k)
    ])
    return parsed._replace(
        scheme=scheme,
        query=clean_query,
        fragment=""
    ).geturl()


def _is_tracking_param(key: str) -> bool:
    lowered = key.lower()
    if lowered in TRACKING_PARAM_EXACT:
        return True
    return any(lowered.startswith(prefix) for prefix in TRACKING_PARAM_PREFIXES)


def _dedupe_preserve_order(items: list[str]) -> list[str]:
    return list(dict.fromkeys(items))
