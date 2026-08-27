import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from models.module import ModuleOut, ModuleCreate
from services.auth import require_admin
from services.db import get_connection

router = APIRouter(tags=["modules"])


def _row_to_module(row) -> ModuleOut:
    return ModuleOut(
        id=row["id"],
        title=row["title"],
        koreanText=row["korean_text"],
        siteNotes=row["site_notes"],
        passThreshold=row["pass_threshold"],
        status=row["status"],
        createdAt=row["created_at"],
        languages=json.loads(row["languages"]),
    )


@router.get("/modules", response_model=list[ModuleOut])
def list_modules():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM modules ORDER BY created_at").fetchall()
    conn.close()
    return [_row_to_module(r) for r in rows]


@router.post("/modules", response_model=ModuleOut, status_code=201, dependencies=[Depends(require_admin)])
def create_module(payload: ModuleCreate):
    module_id = uuid.uuid4().hex
    created_at = datetime.now(timezone.utc).isoformat()
    languages_json = json.dumps(
        {code: lang.model_dump() for code, lang in payload.languages.items()},
        ensure_ascii=False,
    )

    conn = get_connection()
    conn.execute(
        "INSERT INTO modules (id, title, korean_text, site_notes, pass_threshold, status, languages, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (module_id, payload.title, payload.koreanText, payload.siteNotes, payload.passThreshold, "published", languages_json, created_at),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM modules WHERE id = ?", (module_id,)).fetchone()
    conn.close()
    return _row_to_module(row)


@router.patch("/modules/{module_id}/toggle-status", response_model=ModuleOut, dependencies=[Depends(require_admin)])
def toggle_module_status(module_id: str):
    conn = get_connection()
    row = conn.execute("SELECT * FROM modules WHERE id = ?", (module_id,)).fetchone()
    if row is None:
        conn.close()
        raise HTTPException(status_code=404, detail="모듈을 찾을 수 없습니다")

    new_status = "archived" if row["status"] == "published" else "published"
    conn.execute("UPDATE modules SET status = ? WHERE id = ?", (new_status, module_id))
    conn.commit()
    row = conn.execute("SELECT * FROM modules WHERE id = ?", (module_id,)).fetchone()
    conn.close()
    return _row_to_module(row)


@router.delete("/modules/{module_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_module(module_id: str):
    conn = get_connection()
    cur = conn.execute("DELETE FROM modules WHERE id = ?", (module_id,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="모듈을 찾을 수 없습니다")
