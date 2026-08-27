from typing import Literal

from pydantic import BaseModel, Field

IconKey = Literal["helmet", "fall", "electric", "fire", "ppe", "machinery", "chemical", "general"]
LangCode = Literal["vi", "th", "km", "ko"]


class GenerateRequest(BaseModel):
    manual_title: str
    manual_text: str
    lang_code: LangCode
    site_notes: str = ""
    quiz_count: int = Field(default=4, ge=3, le=20)


class Section(BaseModel):
    heading: str
    content: str
    icon: IconKey


class QuizItem(BaseModel):
    question: str
    options: list[str] = Field(min_length=4, max_length=4)
    answer_index: int = Field(ge=0, le=3)
    explanation: str


class GenerateResponse(BaseModel):
    title: str
    sections: list[Section]
    quiz: list[QuizItem] = Field(min_length=3, max_length=20)
    site_greeting: str | None = None
