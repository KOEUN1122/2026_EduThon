from fastapi import APIRouter, Depends, HTTPException

from models.generate import GenerateRequest, GenerateResponse
from services.auth import require_admin
from services.gpt_client import GptGenerationError, generate_content

router = APIRouter(tags=["generate"])


@router.post("/generate", response_model=GenerateResponse, dependencies=[Depends(require_admin)])
def generate(payload: GenerateRequest):
    try:
        return generate_content(
            payload.manual_title, payload.manual_text, payload.lang_code, payload.site_notes, payload.quiz_count
        )
    except GptGenerationError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
