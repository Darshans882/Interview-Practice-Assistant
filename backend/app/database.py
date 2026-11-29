"""SQLite database connection and schema initialization."""

from contextlib import contextmanager
import sqlite3
from typing import Iterator

from app.config import get_settings


def get_connection() -> sqlite3.Connection:
    """Open a configured SQLite connection with row access by column name."""
    settings = get_settings()
    settings.database_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(settings.database_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    """Context manager that commits on success and rolls back on error."""
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create database tables if they do not already exist."""
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                target_role TEXT NOT NULL DEFAULT 'Software Developer',
                experience_level TEXT NOT NULL DEFAULT 'Fresher / Entry-Level',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS interview_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                role TEXT NOT NULL,
                interview_type TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                total_questions INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'in_progress',
                current_question_index INTEGER NOT NULL DEFAULT 0,
                overall_score REAL,
                report_json TEXT,
                created_at TEXT NOT NULL,
                completed_at TEXT,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS interview_questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id INTEGER NOT NULL,
                order_index INTEGER NOT NULL,
                question_text TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'Technical',
                topic TEXT NOT NULL DEFAULT 'General',
                is_followup INTEGER NOT NULL DEFAULT 0,
                parent_question_id INTEGER,
                user_answer TEXT,
                skipped INTEGER NOT NULL DEFAULT 0,
                score REAL,
                evaluation_json TEXT,
                answered_at TEXT,
                FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE,
                FOREIGN KEY (parent_question_id) REFERENCES interview_questions(id) ON DELETE SET NULL
            );

            CREATE INDEX IF NOT EXISTS idx_sessions_user_id
                ON interview_sessions(user_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_questions_session_order
                ON interview_questions(session_id, order_index ASC);
            """
        )
