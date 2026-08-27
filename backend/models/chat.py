from typing import Literal

from pydantic import BaseModel

from models.generate import LangCode

ChatRole = Literal["user", "assistant"]


class ChatMessage(BaseModel):
    role: ChatRole
    content: str


class ChatRequest(BaseModel):
    manual_title: str
    manual_text: str
    section_heading: str
    section_content: str
    lang_code: LangCode
    history: list[ChatMessage] = []
    message: str


class ChatResponse(BaseModel):
    reply: str
