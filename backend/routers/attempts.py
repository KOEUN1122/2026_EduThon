import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from models.attempt import AttemptCreate, AttemptOut
from services.auth import require_admin
from services.db import get_connection

router = APIRouter(tags=["attempts"])


def _row_to_attempt(row) -> AttemptOut:
    return AttemptOut(
        id=row["id"],
        moduleId=row["module_id"],
        moduleTitle=row["module_title"],
        workerName=row["worker_name"],
        workerId=row["worker_id"],
        lang=row["lang"],
        score=row["score"],
        total=row["total"],
        passed=bool(row["passed"]),
        timestamp=row["timestamp"],
    )


@router.get("/attempts", response_model=list[AttemptOut], dependencies=[Depends(require_admin)])
def list_attempts():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM attempts ORDER BY timestamp").fetchall()
    conn.close()
    return [_row_to_attempt(r) for r in rows]


@router.post("/attempts", response_model=AttemptOut, status_code=201)
def create_attempt(payload: AttemptCreate):
    attempt_id = uuid.uuid4().hex
    timestamp = datetime.now(timezone.utc).isoformat()

    conn = get_connection()
    conn.execute(
        """
        INSERT INTO attempts
            (id, module_id, module_title, worker_name, worker_id, lang, score, total, passed, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            attempt_id,
            payload.moduleId,
            payload.moduleTitle,
            payload.workerName,
            payload.workerId,
            payload.lang,
            payload.score,
            payload.total,
            int(payload.passed),
            timestamp,
        ),
    )
    conn.commit()
    conn.close()
    return AttemptOut(id=attempt_id, timestamp=timestamp, **payload.model_dump())
