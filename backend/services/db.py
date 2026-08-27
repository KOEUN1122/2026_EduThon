import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "data.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_connection()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS modules (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            korean_text TEXT NOT NULL,
            status TEXT NOT NULL,
            languages TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS attempts (
            id TEXT PRIMARY KEY,
            module_id TEXT NOT NULL,
            module_title TEXT NOT NULL,
            worker_name TEXT NOT NULL,
            worker_id TEXT,
            lang TEXT NOT NULL,
            score INTEGER NOT NULL,
            total INTEGER NOT NULL,
            passed INTEGER NOT NULL,
            timestamp TEXT NOT NULL
        )
        """
    )
    existing_cols = {row["name"] for row in conn.execute("PRAGMA table_info(modules)").fetchall()}
    if "site_notes" not in existing_cols:
        conn.execute("ALTER TABLE modules ADD COLUMN site_notes TEXT NOT NULL DEFAULT ''")
    if "pass_threshold" not in existing_cols:
        conn.execute("ALTER TABLE modules ADD COLUMN pass_threshold INTEGER NOT NULL DEFAULT 75")

    conn.commit()
    conn.close()
