"""Progress tracking and analytics endpoints."""

from collections import defaultdict
from typing import Any

from fastapi import APIRouter, Depends

from app.database import db_session
from app.schemas import (
    AnalyticsOverviewResponse,
    AnswerEvaluation,
    InterviewSummaryItem,
)
from app.security import get_current_user

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse)
def get_analytics_overview(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> AnalyticsOverviewResponse:
    """Return aggregated performance metrics, score trends, and dimension averages."""
    with db_session() as conn:
        session_rows = conn.execute(
            """
            SELECT
                s.*,
                COUNT(q.id) AS session_question_count,
                SUM(CASE WHEN q.user_answer IS NOT NULL AND TRIM(q.user_answer) != '' THEN 1 ELSE 0 END) AS answered_count
            FROM interview_sessions s
            LEFT JOIN interview_questions q ON q.session_id = s.id
            WHERE s.user_id = ?
            GROUP BY s.id
            ORDER BY s.created_at ASC, s.id ASC
            """,
            (current_user["id"],),
        ).fetchall()

        eval_rows = conn.execute(
            """
            SELECT q.evaluation_json
            FROM interview_questions q
            JOIN interview_sessions s ON s.id = q.session_id
            WHERE s.user_id = ? AND q.evaluation_json IS NOT NULL
            """,
            (current_user["id"],),
        ).fetchall()

    total_sessions = len(session_rows)
    completed = [r for r in session_rows if r["status"] == "completed"]
    completed_sessions = len(completed)
    in_progress_sessions = total_sessions - completed_sessions
    total_questions_answered = sum(r["answered_count"] or 0 for r in session_rows)

    completed_scores = [
        float(r["overall_score"]) for r in completed if r["overall_score"] is not None
    ]
    average_score = (
        round(sum(completed_scores) / len(completed_scores), 1)
        if completed_scores
        else None
    )
    best_score = round(max(completed_scores), 1) if completed_scores else None

    score_trend = [
        {
            "session_id": r["id"],
            "date": (r["completed_at"] or r["created_at"])[:10],
            "label": f"#{idx + 1} {r['role']}",
            "score": round(float(r["overall_score"]), 1),
            "role": r["role"],
            "difficulty": r["difficulty"],
            "interview_type": r["interview_type"],
        }
        for idx, r in enumerate(completed)
        if r["overall_score"] is not None
    ]

    role_groups: dict[str, list[float]] = defaultdict(list)
    diff_groups: dict[str, list[float]] = defaultdict(list)
    for r in completed:
        if r["overall_score"] is not None:
            role_groups[r["role"]].append(float(r["overall_score"]))
            diff_groups[r["difficulty"]].append(float(r["overall_score"]))

    role_breakdown = [
        {
            "role": role,
            "sessions": len(scores),
            "average_score": round(sum(scores) / len(scores), 1),
        }
        for role, scores in sorted(role_groups.items())
    ]

    difficulty_order = {"Easy": 0, "Medium": 1, "Hard": 2}
    difficulty_breakdown = [
        {
            "difficulty": diff,
            "sessions": len(scores),
            "average_score": round(sum(scores) / len(scores), 1),
        }
        for diff, scores in sorted(
            diff_groups.items(), key=lambda item: difficulty_order.get(item[0], 99)
        )
    ]

    dim_totals = {
        "relevance": 0.0,
        "technical_correctness": 0.0,
        "clarity": 0.0,
        "completeness": 0.0,
        "communication_quality": 0.0,
    }
    eval_count = 0
    for row in eval_rows:
        try:
            ev = AnswerEvaluation.model_validate_json(row["evaluation_json"])
        except Exception:
            continue
        eval_count += 1
        dim_totals["relevance"] += ev.dimensions.relevance
        dim_totals["technical_correctness"] += ev.dimensions.technical_correctness
        dim_totals["clarity"] += ev.dimensions.clarity
        dim_totals["completeness"] += ev.dimensions.completeness
        dim_totals["communication_quality"] += ev.dimensions.communication_quality

    dimension_averages = (
        {key: round(val / eval_count, 1) for key, val in dim_totals.items()}
        if eval_count > 0
        else {key: 0.0 for key in dim_totals}
    )

    recent_sessions = [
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
        for r in reversed(session_rows[-5:])
    ]

    return AnalyticsOverviewResponse(
        total_sessions=total_sessions,
        completed_sessions=completed_sessions,
        in_progress_sessions=in_progress_sessions,
        total_questions_answered=total_questions_answered,
        average_score=average_score,
        best_score=best_score,
        score_trend=score_trend,
        role_breakdown=role_breakdown,
        difficulty_breakdown=difficulty_breakdown,
        dimension_averages=dimension_averages,
        recent_sessions=recent_sessions,
    )
