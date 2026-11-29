"""Interview session lifecycle endpoints."""

from datetime import datetime, timezone
import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.database import db_session
from app.schemas import (
    AnswerEvaluation,
    FinalReport,
    FollowupRequest,
    InterviewCreateRequest,
    InterviewQuestionResponse,
    InterviewSessionResponse,
    InterviewSummaryItem,
    SkipQuestionRequest,
    SubmitAnswerRequest,
)
from app.security import get_current_user
from app.services import llm_service

router = APIRouter(prefix="/api/interviews", tags=["Interviews"])


class SubmitAnswerResponse(BaseModel):
    question: InterviewQuestionResponse
    session: InterviewSessionResponse


class FollowupCreatedResponse(BaseModel):
    followup_question: InterviewQuestionResponse
    rationale: str
    session: InterviewSessionResponse


class AdvanceQuestionRequest(BaseModel):
    index: int


def _parse_question_row(row: sqlite3.Row) -> InterviewQuestionResponse:
    eval_obj = (
        AnswerEvaluation.model_validate_json(row["evaluation_json"])
        if row["evaluation_json"]
        else None
    )
    return InterviewQuestionResponse(
        id=row["id"],
        order_index=row["order_index"],
        question_text=row["question_text"],
        category=row["category"],
        topic=row["topic"],
        is_followup=bool(row["is_followup"]),
        parent_question_id=row["parent_question_id"],
        user_answer=row["user_answer"],
        skipped=bool(row["skipped"]),
        score=row["score"],
        evaluation=eval_obj,
        answered_at=row["answered_at"],
    )


def _load_session_response(
    conn: sqlite3.Connection,
    session_id: int,
    user_id: int,
) -> InterviewSessionResponse:
    session_row = conn.execute(
        "SELECT * FROM interview_sessions WHERE id = ? AND user_id = ?",
        (session_id, user_id),
    ).fetchone()
    if session_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview session not found.",
        )

    question_rows = conn.execute(
        "SELECT * FROM interview_questions WHERE session_id = ? ORDER BY order_index ASC, id ASC",
        (session_id,),
    ).fetchall()
    questions = [_parse_question_row(q) for q in question_rows]

    report_obj = (
        FinalReport.model_validate_json(session_row["report_json"])
        if session_row["report_json"]
        else None
    )

    return InterviewSessionResponse(
        id=session_row["id"],
        role=session_row["role"],
        interview_type=session_row["interview_type"],
        difficulty=session_row["difficulty"],
        total_questions=session_row["total_questions"],
        session_question_count=len(questions),
        status=session_row["status"],
        current_question_index=session_row["current_question_index"],
        overall_score=session_row["overall_score"],
        report=report_obj,
        created_at=session_row["created_at"],
        completed_at=session_row["completed_at"],
        questions=questions,
    )


@router.post("", response_model=InterviewSessionResponse, status_code=status.HTTP_201_CREATED)
def create_interview(
    payload: InterviewCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewSessionResponse:
    """Create a new interview session with LLM-generated questions."""
    generated = llm_service.generate_questions(
        payload.role,
        payload.interview_type,
        payload.difficulty,
        payload.question_count,
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        cursor = conn.execute(
            """
            INSERT INTO interview_sessions (
                user_id, role, interview_type, difficulty, total_questions,
                status, current_question_index, created_at
            )
            VALUES (?, ?, ?, ?, ?, 'in_progress', 0, ?)
            """,
            (
                current_user["id"],
                payload.role,
                payload.interview_type,
                payload.difficulty,
                payload.question_count,
                now_iso,
            ),
        )
        session_id = cursor.lastrowid

        for idx, item in enumerate(generated.questions):
            conn.execute(
                """
                INSERT INTO interview_questions (
                    session_id, order_index, question_text, category, topic, is_followup
                )
                VALUES (?, ?, ?, ?, ?, 0)
                """,
                (session_id, idx, item.question, item.category, item.topic),
            )

        return _load_session_response(conn, session_id, current_user["id"])


@router.get("", response_model=list[InterviewSummaryItem])
def list_interviews(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[InterviewSummaryItem]:
    """List all interview sessions belonging to the current user."""
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT
                s.*,
                COUNT(q.id) AS session_question_count,
                SUM(CASE WHEN q.user_answer IS NOT NULL AND TRIM(q.user_answer) != '' THEN 1 ELSE 0 END) AS answered_count
            FROM interview_sessions s
            LEFT JOIN interview_questions q ON q.session_id = s.id
            WHERE s.user_id = ?
            GROUP BY s.id
            ORDER BY s.created_at DESC, s.id DESC
            """,
            (current_user["id"],),
        ).fetchall()

    return [
        InterviewSummaryItem(
            id=r["id"],
            role=r["role"],
            interview_type=r["interview_type"],
            difficulty=r["difficulty"],
            total_questions=r["total_questions"],
            session_question_count=r["session_question_count"] or 0,
            answered_count=r["answered_count"] or 0,
            status=r["status"],
            overall_score=r["overall_score"],
            created_at=r["created_at"],
            completed_at=r["completed_at"],
        )
        for r in rows
    ]


@router.get("/{session_id}", response_model=InterviewSessionResponse)
def get_interview(
    session_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewSessionResponse:
    """Return a single interview session with all questions, answers, feedback, and report."""
    with db_session() as conn:
        return _load_session_response(conn, session_id, current_user["id"])


@router.post("/{session_id}/answer", response_model=SubmitAnswerResponse)
def submit_answer(
    session_id: int,
    payload: SubmitAnswerRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> SubmitAnswerResponse:
    """Submit an answer for a question and evaluate it with the LLM."""
    with db_session() as conn:
        session = _load_session_response(conn, session_id, current_user["id"])
        if session.status == "completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This interview session is already completed.",
            )

        target_q = next((q for q in session.questions if q.id == payload.question_id), None)
        if target_q is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found in this interview session.",
            )

    evaluation = llm_service.evaluate_answer(
        target_q.question_text,
        payload.answer,
        session.role,
        interview_type=session.interview_type,
        difficulty=session.difficulty,
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        conn.execute(
            """
            UPDATE interview_questions
            SET user_answer = ?, skipped = 0, score = ?, evaluation_json = ?, answered_at = ?
            WHERE id = ? AND session_id = ?
            """,
            (
                payload.answer,
                evaluation.score,
                evaluation.model_dump_json(),
                now_iso,
                payload.question_id,
                session_id,
            ),
        )
        updated_session = _load_session_response(conn, session_id, current_user["id"])
        updated_question = next(
            q for q in updated_session.questions if q.id == payload.question_id
        )

    return SubmitAnswerResponse(question=updated_question, session=updated_session)


@router.post("/{session_id}/followup", response_model=FollowupCreatedResponse)
def request_followup(
    session_id: int,
    payload: FollowupRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> FollowupCreatedResponse:
    """Generate and insert a contextual follow-up question right after an answered question."""
    with db_session() as conn:
        session = _load_session_response(conn, session_id, current_user["id"])
        if session.status == "completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot add follow-up questions to a completed interview.",
            )
        target_q = next((q for q in session.questions if q.id == payload.question_id), None)
        if target_q is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found in this interview session.",
            )
        if not target_q.user_answer:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please answer the question before requesting a follow-up.",
            )

    existing_texts = [q.question_text for q in session.questions]
    followup = llm_service.generate_followup(
        target_q.question_text,
        target_q.user_answer,
        role=session.role,
        interview_type=session.interview_type,
        difficulty=session.difficulty,
        existing_questions=existing_texts,
    )

    insert_order = target_q.order_index + 1
    with db_session() as conn:
        conn.execute(
            """
            UPDATE interview_questions
            SET order_index = order_index + 1
            WHERE session_id = ? AND order_index >= ?
            """,
            (session_id, insert_order),
        )
        cursor = conn.execute(
            """
            INSERT INTO interview_questions (
                session_id, order_index, question_text, category, topic,
                is_followup, parent_question_id
            )
            VALUES (?, ?, ?, 'Follow-up', ?, 1, ?)
            """,
            (
                session_id,
                insert_order,
                followup.followup_question,
                followup.topic or target_q.topic,
                target_q.id,
            ),
        )
        new_q_id = cursor.lastrowid
        conn.execute(
            "UPDATE interview_sessions SET current_question_index = ? WHERE id = ?",
            (insert_order, session_id),
        )
        updated_session = _load_session_response(conn, session_id, current_user["id"])
        new_question = next(q for q in updated_session.questions if q.id == new_q_id)

    return FollowupCreatedResponse(
        followup_question=new_question,
        rationale=followup.rationale,
        session=updated_session,
    )


@router.post("/{session_id}/skip", response_model=InterviewSessionResponse)
def skip_question(
    session_id: int,
    payload: SkipQuestionRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewSessionResponse:
    """Skip the current unanswered question and advance to the next one."""
    with db_session() as conn:
        session = _load_session_response(conn, session_id, current_user["id"])
        if session.status == "completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This interview session is already completed.",
            )
        target_q = next((q for q in session.questions if q.id == payload.question_id), None)
        if target_q is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found in this interview session.",
            )

        if not target_q.user_answer:
            conn.execute(
                "UPDATE interview_questions SET skipped = 1 WHERE id = ?",
                (payload.question_id,),
            )

        next_index = min(target_q.order_index + 1, max(0, len(session.questions) - 1))
        conn.execute(
            "UPDATE interview_sessions SET current_question_index = ? WHERE id = ?",
            (next_index, session_id),
        )
        return _load_session_response(conn, session_id, current_user["id"])


@router.post("/{session_id}/advance", response_model=InterviewSessionResponse)
def advance_question(
    session_id: int,
    payload: AdvanceQuestionRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewSessionResponse:
    """Persist the user's active question index within an in-progress session."""
    with db_session() as conn:
        session = _load_session_response(conn, session_id, current_user["id"])
        clamped = max(0, min(payload.index, max(0, len(session.questions) - 1)))
        conn.execute(
            "UPDATE interview_sessions SET current_question_index = ? WHERE id = ?",
            (clamped, session_id),
        )
        return _load_session_response(conn, session_id, current_user["id"])


@router.post("/{session_id}/finish", response_model=InterviewSessionResponse)
def finish_interview(
    session_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> InterviewSessionResponse:
    """Complete the interview session and generate the final LLM performance report."""
    with db_session() as conn:
        session = _load_session_response(conn, session_id, current_user["id"])
        if session.status == "completed" and session.report is not None:
            return session

        attempted = [q for q in session.questions if q.user_answer]
        if not attempted:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please answer at least one question before finishing the interview.",
            )

    history = [
        {
            "question_text": q.question_text,
            "topic": q.topic,
            "category": q.category,
            "user_answer": q.user_answer,
            "score": q.score,
            "evaluation": q.evaluation.model_dump() if q.evaluation else {},
        }
        for q in attempted
    ]

    report = llm_service.generate_final_report(
        history,
        role=session.role,
        interview_type=session.interview_type,
        difficulty=session.difficulty,
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        conn.execute(
            """
            UPDATE interview_sessions
            SET status = 'completed', overall_score = ?, report_json = ?, completed_at = ?
            WHERE id = ? AND user_id = ?
            """,
            (
                report.overall_score,
                report.model_dump_json(),
                now_iso,
                session_id,
                current_user["id"],
            ),
        )
        return _load_session_response(conn, session_id, current_user["id"])


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_interview(
    session_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> None:
    """Delete an interview session belonging to the current user."""
    with db_session() as conn:
        result = conn.execute(
            "DELETE FROM interview_sessions WHERE id = ? AND user_id = ?",
            (session_id, current_user["id"]),
        )
        if result.rowcount == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Interview session not found.",
            )
