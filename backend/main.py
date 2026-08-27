from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import attempts, auth, chat, generate, health, modules
from services.config import get_settings
from services.db import init_db

settings = get_settings()
init_db()

app = FastAPI(title="SafeBridge API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    # 개발 중 Vite가 포트 충돌 시 5174, 5175... 로 옮겨가므로 localhost의 모든 포트를 허용
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1):\d+$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(generate.router)
app.include_router(modules.router)
app.include_router(attempts.router)
app.include_router(chat.router)
