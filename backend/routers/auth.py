from fastapi import APIRouter, Header, HTTPException

from models.auth import LoginRequest, LoginResponse
from services.auth import create_session, revoke_session
from services.config import get_settings

router = APIRouter(tags=["auth"])


@router.post("/auth/login", response_model=LoginResponse)
def login(payload: LoginRequest):
    settings = get_settings()
    if not settings.admin_password or payload.password != settings.admin_password:
        raise HTTPException(status_code=401, detail="비밀번호가 올바르지 않습니다")
    return LoginResponse(token=create_session())


@router.post("/auth/logout", status_code=204)
def logout(authorization: str | None = Header(default=None)):
    if authorization and authorization.startswith("Bearer "):
        revoke_session(authorization.removeprefix("Bearer "))
