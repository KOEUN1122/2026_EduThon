from typing import Literal

from pydantic import BaseModel, Field

from models.generate import GenerateResponse

ModuleStatus = Literal["published", "archived"]


class ModuleCreate(BaseModel):
    title: str
    koreanText: str
    siteNotes: str = ""
    passThreshold: int = Field(default=75, ge=0, le=100)
    languages: dict[str, GenerateResponse]


class ModuleOut(BaseModel):
    id: str
    title: str
    koreanText: str
    siteNotes: str = ""
    passThreshold: int = 75
    status: ModuleStatus
    createdAt: str
    languages: dict[str, GenerateResponse]
