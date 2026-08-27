from pydantic import BaseModel


class AttemptCreate(BaseModel):
    moduleId: str
    moduleTitle: str
    workerName: str
    workerId: str | None = None
    lang: str
    score: int
    total: int
    passed: bool


class AttemptOut(AttemptCreate):
    id: str
    timestamp: str
