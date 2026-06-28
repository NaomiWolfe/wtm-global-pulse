import httpx
import pytest

from pipeline.settings import Settings
from pipeline.sources.advocu import iter_member_profiles


@pytest.fixture(autouse=True)
def _no_sleep(monkeypatch):
    monkeypatch.setattr("pipeline.sources.advocu.client.time.sleep", lambda _: None)


def _member(user_id: str, **overrides) -> dict:
    """Minimum valid Advocu member payload — fields downstream validation requires."""
    payload = {
        "userId": user_id,
        "data": {
            "firstName": "First",
            "lastName": "Last",
            "email": f"{user_id}@example.test",
            "country": "Nigeria",
        },
    }
    payload.update(overrides)
    return payload


def _settings() -> Settings:
    return Settings(  # type: ignore[call-arg]
        advocu_token_url="https://auth.advocu.test/realms/test/protocol/openid-connect/token",
        advocu_client_id="test-client",
        advocu_client_secret="test-secret",
        advocu_base_url="https://api.advocu.test/v1/wtm",
        advocu_page_size=2,
        mongodb_uri="mongodb://localhost:27017",
    )


def _install_transport(monkeypatch, handler):
    transport = httpx.MockTransport(handler)
    real_client_cls = httpx.Client

    def fake_client(*args, **kwargs):
        kwargs["transport"] = transport
        return real_client_cls(*args, **kwargs)

    monkeypatch.setattr("pipeline.sources.advocu.client.httpx.Client", fake_client)


def _token_response() -> httpx.Response:
    return httpx.Response(
        200,
        json={
            "access_token": "test-token",
            "expires_in": 300,
            "token_type": "Bearer",
        },
    )


def _is_token_request(request: httpx.Request) -> bool:
    return request.url.path.endswith("/openid-connect/token")


def _assert_token_request(request: httpx.Request) -> None:
    assert request.method == "POST"
    body = dict(item.split("=", 1) for item in request.content.decode().split("&"))
    assert body["grant_type"] == "client_credentials"
    assert body["client_id"] == "test-client"
    assert body["client_secret"] == "test-secret"


def _empty_users_handler(_request: httpx.Request) -> httpx.Response:
    return httpx.Response(200, json={"content": []})


def _is_users_request(request: httpx.Request) -> bool:
    return request.url.path.endswith("/users")


def _with_token(member_handler, users_handler=_empty_users_handler):
    def handler(request: httpx.Request) -> httpx.Response:
        if _is_token_request(request):
            _assert_token_request(request)
            return _token_response()
        if _is_users_request(request):
            return users_handler(request)
        return member_handler(request)

    return handler


def test_paginates_until_empty_content(monkeypatch):
    pages = {
        0: {"content": [_member("a"), _member("b")]},
        1: {"content": [_member("c")]},
        2: {"content": []},
    }
    seen_pages: list[int] = []

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["Authorization"] == "Bearer test-token"
        page = int(request.url.params["page"])
        size = int(request.url.params["size"])
        assert size == 2
        seen_pages.append(page)
        return httpx.Response(200, json=pages[page])

    _install_transport(monkeypatch, _with_token(handler))
    ids = [m.userId for m in iter_member_profiles(_settings())]
    assert ids == ["a", "b", "c"]
    assert seen_pages == [0, 1, 2]



def test_retries_on_429(monkeypatch):
    state = {"attempts": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        state["attempts"] += 1
        if state["attempts"] == 1:
            return httpx.Response(429, headers={"Retry-After": "0"}, json={})
        page = int(request.url.params["page"])
        if page == 0:
            return httpx.Response(200, json={"content": [_member("x")]})
        return httpx.Response(200, json={"content": []})

    _install_transport(monkeypatch, _with_token(handler))
    ids = [m.userId for m in iter_member_profiles(_settings())]
    assert ids == ["x"]
    assert state["attempts"] >= 2  # first 429, then success


def test_retries_on_5xx_then_succeeds(monkeypatch):
    state = {"attempts": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        state["attempts"] += 1
        if state["attempts"] == 1:
            return httpx.Response(503, json={})
        page = int(request.url.params["page"])
        if page == 0:
            return httpx.Response(200, json={"content": [_member("y")]})
        return httpx.Response(200, json={"content": []})

    _install_transport(monkeypatch, _with_token(handler))
    ids = [m.userId for m in iter_member_profiles(_settings())]
    assert ids == ["y"]


def test_fetches_fresh_token_once_per_run(monkeypatch):
    counts = {"token": 0, "profiles": 0, "users": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        if _is_token_request(request):
            _assert_token_request(request)
            counts["token"] += 1
            return _token_response()
        assert request.headers["Authorization"] == "Bearer test-token"
        if _is_users_request(request):
            counts["users"] += 1
            return httpx.Response(200, json={"content": []})
        counts["profiles"] += 1
        page = int(request.url.params["page"])
        if page == 0:
            return httpx.Response(200, json={"content": [_member("p1")]})
        if page == 1:
            return httpx.Response(200, json={"content": [_member("p2")]})
        return httpx.Response(200, json={"content": []})

    _install_transport(monkeypatch, handler)
    ids = [m.userId for m in iter_member_profiles(_settings())]
    assert ids == ["p1", "p2"]
    assert counts["token"] == 1  # exchanged exactly once across both endpoints
    assert counts["profiles"] == 3  # pages 0, 1, 2 (empty)
    assert counts["users"] >= 1  # /users also fetched with same token


def test_enriches_members_with_avatars_from_users(monkeypatch):
    user_pages = {
        0: {
            "content": [
                {"userId": "a", "avatar": "https://cdn.advocu.test/a.jpg"},
                {"userId": "b", "avatar": "https://cdn.advocu.test/b.jpg"},
            ]
        },
        1: {"content": [{"userId": "c", "avatar": None}]},
        2: {"content": []},
    }

    def users_handler(request: httpx.Request) -> httpx.Response:
        page = int(request.url.params["page"])
        return httpx.Response(200, json=user_pages[page])

    def member_handler(request: httpx.Request) -> httpx.Response:
        page = int(request.url.params["page"])
        if page == 0:
            return httpx.Response(
                200,
                json={"content": [_member("a"), _member("b"), _member("c")]},
            )
        return httpx.Response(200, json={"content": []})

    _install_transport(monkeypatch, _with_token(member_handler, users_handler))
    members = list(iter_member_profiles(_settings()))
    assert [m.userId for m in members] == ["a", "b", "c"]
    assert members[0].avatar == "https://cdn.advocu.test/a.jpg"
    assert members[1].avatar == "https://cdn.advocu.test/b.jpg"
    # User with no avatar in /users → avatar is None
    assert members[2].avatar is None


def test_member_not_in_users_map_gets_null_avatar(monkeypatch):
    def users_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"content": []})

    def member_handler(request: httpx.Request) -> httpx.Response:
        page = int(request.url.params["page"])
        if page == 0:
            return httpx.Response(200, json={"content": [_member("orphan")]})
        return httpx.Response(200, json={"content": []})

    _install_transport(monkeypatch, _with_token(member_handler, users_handler))
    members = list(iter_member_profiles(_settings()))
    assert [m.userId for m in members] == ["orphan"]
    assert members[0].avatar is None


def test_users_endpoint_failure_degrades_to_empty_avatars(monkeypatch):
    def users_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={})

    def member_handler(request: httpx.Request) -> httpx.Response:
        page = int(request.url.params["page"])
        if page == 0:
            return httpx.Response(200, json={"content": [_member("z")]})
        return httpx.Response(200, json={"content": []})

    _install_transport(monkeypatch, _with_token(member_handler, users_handler))
    members = list(iter_member_profiles(_settings()))
    assert [m.userId for m in members] == ["z"]
    assert members[0].avatar is None


def test_member_profiles_failure_still_fatal(monkeypatch):
    def member_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={})

    _install_transport(monkeypatch, _with_token(member_handler))
    with pytest.raises(httpx.HTTPError):
        list(iter_member_profiles(_settings()))


def test_reauths_on_401_and_continues(monkeypatch):
    tokens = {"issued": 0}
    state = {"profile_attempts": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        if _is_token_request(request):
            _assert_token_request(request)
            tokens["issued"] += 1
            return httpx.Response(
                200,
                json={
                    "access_token": f"token-{tokens['issued']}",
                    "expires_in": 300,
                    "token_type": "Bearer",
                },
            )
        if _is_users_request(request):
            return httpx.Response(200, json={"content": []})
        state["profile_attempts"] += 1
        if state["profile_attempts"] == 1:  # token expired mid-pagination
            assert request.headers["Authorization"] == "Bearer token-1"
            return httpx.Response(401, json={})
        # after re-auth every request carries the refreshed token
        assert request.headers["Authorization"] == "Bearer token-2"
        page = int(request.url.params["page"])
        if page == 0:
            return httpx.Response(200, json={"content": [_member("m")]})
        return httpx.Response(200, json={"content": []})

    _install_transport(monkeypatch, handler)
    ids = [m.userId for m in iter_member_profiles(_settings())]
    assert ids == ["m"]
    assert tokens["issued"] == 2  # startup token + one refresh on 401


def test_persistent_401_is_fatal(monkeypatch):
    def member_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={})

    _install_transport(monkeypatch, _with_token(member_handler))
    with pytest.raises(httpx.HTTPStatusError):
        list(iter_member_profiles(_settings()))
