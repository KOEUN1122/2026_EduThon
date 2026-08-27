import secrets
import time

from fastapi import Header, HTTPException

SESSION_TTL_SECONDS = 12 * 60 * 60  # 12시간

_sessions: dict[str, float] = {}


def create_session() -> str:
    token = secrets.token_urlsafe(32)
    _sessions[token] = time.time() + SESSION_TTL_SECONDS
    return token


def revoke_session(token: str) -> None:
    _sessions.pop(token, None)


def _is_valid(token: str) -> bool:
    expiry = _sessions.get(token)
    if expiry is None:
        return False
    if expiry < time.time():
        _sessions.pop(token, None)
        return False
    return True


def require_admin(authorization: str | None = Header(default=None)) -> None:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="로그인이 필요합니다")
    token = authorization.removeprefix("Bearer ")
    if not _is_valid(token):
        raise HTTPException(status_code=401, detail="세션이 만료됐습니다. 다시 로그인해주세요")
