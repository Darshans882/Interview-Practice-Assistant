"""Unit tests for LLM service module structured JSON parsing, deduplication, and error handling."""

from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

from app.services import llm_service
from app.services.llm_service import LLMConfigurationError, LLMServiceError


def _fake_chat_response(content: str):
    return SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
    )


def test_missing_api_key_raises_configuration_error(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    from app.config import get_settings

    get_settings.cache_clear()
    with pytest.raises(LLMConfigurationError):
        llm_service.generate_questions("Python Developer", "Technical Interview", "Medium", 5)


def test_generate_questions_deduplicates_and_validates(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    from app.config import get_settings

    get_settings.cache_clear()

    payload_round_1 = """```json
    {
      "questions": [
        {"question": "Explain Python's GIL and its impact on multithreading.", "category": "Technical", "topic": "Concurrency"},
        {"question": "Explain Python's GIL and its impact on multithreading!", "category": "Technical", "topic": "Concurrency"},
        {"question": "How do Python decorators work under the hood?", "category": "Technical", "topic": "Decorators"}
      ]
    }
    ```"""
    payload_round_2 = """{
      "questions": [
        {"question": "Describe how you would optimize a slow SQL query in a Python backend.", "category": "Scenario", "topic": "Databases"}
      ]
    }"""

    mock_client = MagicMock()
    mock_client.chat.completions.create.side_effect = [
        _fake_chat_response(payload_round_1),
        _fake_chat_response(payload_round_2),
    ]

    with patch("app.services.llm_service._get_client", return_value=(mock_client, "gpt-4o-mini")):
        res = llm_service.generate_questions("Python Developer", "Technical Interview", "Medium", 3)

    assert len(res.questions) == 3
    assert len({q.question for q in res.questions}) == 3


def test_evaluate_answer_clamps_score_and_verdict():
    payload = """{
      "score": 8.6,
      "verdict": "Needs Improvement",
      "score_explanation": "Solid explanation covering key points.",
      "overall_feedback": "Good structure and clarity.",
      "dimensions": {
        "relevance": 9.0,
        "technical_correctness": 8.5,
        "clarity": 8.5,
        "completeness": 8.0,
        "communication_quality": 9.0
      },
      "strengths": ["Clear explanation"],
      "areas_for_improvement": ["Mention edge cases"],
      "suggested_better_answer": "A complete answer would also address..."
    }"""
    mock_client = MagicMock()
    mock_client.chat.completions.create.return_value = _fake_chat_response(payload)

    with patch("app.services.llm_service._get_client", return_value=(mock_client, "gpt-4o-mini")):
        ev = llm_service.evaluate_answer("What is REST?", "REST uses HTTP methods.", "Web Developer")

    assert ev.score == 8.6
    assert ev.verdict == "Strong"


def test_generate_followup_and_final_report():
    followup_payload = """{
      "followup_question": "How would you handle idempotency for POST requests in that API?",
      "rationale": "Tests practical API reliability understanding.",
      "topic": "API Design"
    }"""
    report_payload = """{
      "overall_score": 1.0,
      "performance_level": "Strong Progress",
      "summary": "Great overall grasp of core concepts with room for deeper examples.",
      "total_questions_attempted": 99,
      "correct_answers": 0,
      "partially_correct_answers": 0,
      "needs_improvement_answers": 0,
      "strong_areas": ["REST Fundamentals"],
      "weak_areas": ["Distributed Transactions"],
      "improvement_suggestions": ["Practice system trade-offs"],
      "recommended_topics": ["Idempotency", "Caching"]
    }"""

    mock_client = MagicMock()
    mock_client.chat.completions.create.side_effect = [
        _fake_chat_response(followup_payload),
        _fake_chat_response(report_payload),
    ]

    with patch("app.services.llm_service._get_client", return_value=(mock_client, "gpt-4o-mini")):
        fu = llm_service.generate_followup("What is REST?", "Representational state transfer.")
        report = llm_service.generate_final_report(
            [
                {
                    "question_text": "What is REST?",
                    "topic": "APIs",
                    "category": "Technical",
                    "user_answer": "An architectural style over HTTP.",
                    "score": 8.0,
                    "evaluation": {"strengths": ["Clear"], "areas_for_improvement": ["More detail"]},
                },
                {
                    "question_text": "Explain CAP theorem.",
                    "topic": "Distributed Systems",
                    "category": "Technical",
                    "user_answer": "Consistency and availability.",
                    "score": 6.0,
                    "evaluation": {"strengths": ["Concise"], "areas_for_improvement": ["Partition tolerance"]},
                },
            ],
            role="Software Developer",
        )

    assert "idempotency" in fu.followup_question.lower()
    assert report.overall_score == 7.0
    assert report.total_questions_attempted == 2
    assert report.correct_answers == 1
    assert report.partially_correct_answers == 1
    assert report.needs_improvement_answers == 0
    assert "guarantee" in report.disclaimer.lower()


def test_invalid_json_retries_and_fails_cleanly():
    mock_client = MagicMock()
    mock_client.chat.completions.create.side_effect = [
        _fake_chat_response("not json at all"),
        _fake_chat_response("still invalid"),
    ]
    with patch("app.services.llm_service._get_client", return_value=(mock_client, "gpt-4o-mini")):
        with pytest.raises(LLMServiceError):
            llm_service.generate_followup("Q?", "A.")
