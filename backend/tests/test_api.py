"""End-to-end API tests covering auth, interview flow, follow-ups, report, and analytics."""

from unittest.mock import patch

import httpx
import pytest

from app.config import get_settings
from app.database import init_db
from app.main import app
from app.schemas import (
    AnswerEvaluation,
    EvaluationDimensions,
    FinalReport,
    FollowupQuestionResponse,
    GeneratedQuestionItem,
    GeneratedQuestionsResponse,
)

pytestmark = pytest.mark.anyio


@pytest.fixture()
def anyio_backend():
    return "asyncio"


@pytest.fixture()
async def client(tmp_path, monkeypatch):
    db_file = tmp_path / "test_interview.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-for-unit-tests-at-least-32-bytes")
    get_settings.cache_clear()
    init_db()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac


def _mock_questions(role, interview_type, difficulty, count, **_kwargs):
    return GeneratedQuestionsResponse(
        questions=[
            GeneratedQuestionItem(
                question=f"[{role} | {difficulty}] Question {i + 1}: Explain concept {i + 1} in detail?",
                category="Technical" if i % 2 == 0 else "Scenario",
                topic=f"Topic {i + 1}",
                expected_focus="Key trade-offs and examples",
            )
            for i in range(count)
        ]
    )


def _mock_eval(question, answer, role, **_kwargs):
    return AnswerEvaluation(
        score=8.0,
        verdict="Strong",
        score_explanation="Clear and accurate response tailored to the role.",
        overall_feedback="Great explanation with good structure.",
        dimensions=EvaluationDimensions(
            relevance=8.5,
            technical_correctness=8.0,
            clarity=8.0,
            completeness=7.5,
            communication_quality=8.0,
        ),
        strengths=["Structured explanation", "Relevant terminology"],
        areas_for_improvement=["Include a concrete production example"],
        suggested_better_answer="An even stronger response would include metrics and edge cases.",
    )


def _mock_followup(question, answer, **_kwargs):
    return FollowupQuestionResponse(
        followup_question="Can you walk through an edge case where this approach breaks down?",
        rationale="Probes edge-case thinking.",
        topic="Edge Cases",
    )


def _mock_report(history, **_kwargs):
    return FinalReport(
        overall_score=8.0,
        performance_level="Interview Ready",
        summary="Strong mock performance demonstrating solid fundamentals.",
        total_questions_attempted=len(history),
        correct_answers=len(history),
        partially_correct_answers=0,
        needs_improvement_answers=0,
        strong_areas=["Core Fundamentals"],
        weak_areas=["Edge-Case Analysis"],
        improvement_suggestions=["Add quantifiable outcomes in scenario answers"],
        recommended_topics=["System Trade-offs", "Error Handling"],
    )


async def test_health_and_unauthenticated_guard(client: httpx.AsyncClient):
    health = await client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    unauth = await client.get("/api/interviews")
    assert unauth.status_code == 401


async def test_full_user_and_interview_flow(client: httpx.AsyncClient):
    # 1. Register user
    reg = await client.post(
        "/api/auth/register",
        json={
            "full_name": "Aarav Sharma",
            "email": "aarav@example.com",
            "password": "securepassword123",
            "target_role": "Python Developer",
            "experience_level": "Fresher / Entry-Level",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Duplicate email blocked
    dup = await client.post(
        "/api/auth/register",
        json={
            "full_name": "Aarav Duplicate",
            "email": "aarav@example.com",
            "password": "securepassword123",
        },
    )
    assert dup.status_code == 409

    # Login works
    login = await client.post(
        "/api/auth/login",
        json={"email": "aarav@example.com", "password": "securepassword123"},
    )
    assert login.status_code == 200

    # 2. Start interview session
    with patch("app.services.llm_service.generate_questions", side_effect=_mock_questions):
        created = await client.post(
            "/api/interviews",
            headers=headers,
            json={
                "role": "Python Developer",
                "interview_type": "Technical Interview",
                "difficulty": "Medium",
                "question_count": 5,
            },
        )
    assert created.status_code == 201
    session = created.json()
    session_id = session["id"]
    assert session["total_questions"] == 5
    assert len(session["questions"]) == 5

    # 3. Submit answer to Question 1
    q1_id = session["questions"][0]["id"]
    with patch("app.services.llm_service.evaluate_answer", side_effect=_mock_eval):
        ans_res = await client.post(
            f"/api/interviews/{session_id}/answer",
            headers=headers,
            json={"question_id": q1_id, "answer": "Generators yield values lazily using constant memory."},
        )
    assert ans_res.status_code == 200
    assert ans_res.json()["question"]["score"] == 8.0
    assert ans_res.json()["question"]["evaluation"]["verdict"] == "Strong"

    # 4. Request contextual follow-up
    with patch("app.services.llm_service.generate_followup", side_effect=_mock_followup):
        fu_res = await client.post(
            f"/api/interviews/{session_id}/followup",
            headers=headers,
            json={"question_id": q1_id},
        )
    assert fu_res.status_code == 200
    fu_session = fu_res.json()["session"]
    assert len(fu_session["questions"]) == 6
    assert fu_session["questions"][1]["is_followup"] is True
    assert fu_session["current_question_index"] == 1

    # Answer follow-up
    fu_id = fu_session["questions"][1]["id"]
    with patch("app.services.llm_service.evaluate_answer", side_effect=_mock_eval):
        await client.post(
            f"/api/interviews/{session_id}/answer",
            headers=headers,
            json={"question_id": fu_id, "answer": "Memory exhaustion can happen if consumers buffer everything."},
        )

    # 5. Finish interview and generate final report
    with patch("app.services.llm_service.generate_final_report", side_effect=_mock_report):
        fin = await client.post(f"/api/interviews/{session_id}/finish", headers=headers)
    assert fin.status_code == 200
    finished = fin.json()
    assert finished["status"] == "completed"
    assert finished["overall_score"] == 8.0
    assert finished["report"]["total_questions_attempted"] == 2

    # 6. Check history & analytics
    hist = await client.get("/api/interviews", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) == 1

    analytics = await client.get("/api/analytics/overview", headers=headers)
    assert analytics.status_code == 200
    ov = analytics.json()
    assert ov["completed_sessions"] == 1
    assert ov["average_score"] == 8.0
    assert ov["total_questions_answered"] == 2
    assert len(ov["score_trend"]) == 1

    # 7. Cross-user isolation check
    reg2 = await client.post(
        "/api/auth/register",
        json={
            "full_name": "Other User",
            "email": "other@example.com",
            "password": "securepassword123",
        },
    )
    headers2 = {"Authorization": f"Bearer {reg2.json()['access_token']}"}
    forbidden = await client.get(f"/api/interviews/{session_id}", headers=headers2)
    assert forbidden.status_code == 404
