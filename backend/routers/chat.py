from fastapi import APIRouter, HTTPException

from models.chat import ChatRequest, ChatResponse
from services.gpt_client import GptGenerationError, chat_reply

router = APIRouter(tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest):
    try:
        reply = chat_reply(
            payload.manual_title,
            payload.manual_text,
            payload.section_heading,
            payload.section_content,
            payload.lang_code,
            payload.history,
            payload.message,
        )
        return ChatResponse(reply=reply)
    except GptGenerationError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
