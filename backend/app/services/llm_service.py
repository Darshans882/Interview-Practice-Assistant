"""LLM Service Module for dynamic interview question generation, evaluation, follow-ups, and reporting."""

import json
import re
import time
from typing import Any

from openai import (
    APIConnectionError,
    APIError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    OpenAI,
    RateLimitError,
)
from pydantic import BaseModel, ValidationError

from app.config import get_settings
from app.schemas import (
    AnswerEvaluation,
    FinalReport,
    FollowupQuestionResponse,
    GeneratedQuestionItem,
    GeneratedQuestionsResponse,
)

SUPPORTIVE_DISCLAIMER = (
    "This AI-generated evaluation is intended solely for constructive practice and skill "
    "development. Scores reflect rubric-based feedback on your practice response and do not "
    "guarantee actual interview outcomes."
)


class LLMServiceError(Exception):
    """Raised when an LLM API call fails or returns invalid data."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class LLMConfigurationError(LLMServiceError):
    """Raised when required LLM API configuration is missing."""

    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=503)


def _get_client() -> tuple[OpenAI, str]:
    settings = get_settings()
    if not settings.llm_api_key:
        raise LLMConfigurationError(
            "LLM API key is not configured. Set LLM_API_KEY (or OPENAI_API_KEY / GEMINI_API_KEY) "
            "in backend/.env and restart the backend server."
        )
    client = OpenAI(
        api_key=settings.llm_api_key,
        base_url=settings.llm_base_url,
        timeout=settings.llm_timeout_seconds,
    )
    return client, settings.llm_model


def _extract_json_payload(raw_text: str) -> dict[str, Any]:
    """Parse JSON from raw LLM output, stripping markdown code fences if present."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if not match:
            raise LLMServiceError("LLM returned a non-JSON response.")
        try:
            parsed = json.loads(match.group(0))
        except json.JSONDecodeError as exc:
            raise LLMServiceError(f"LLM returned malformed JSON: {exc}") from exc

    if not isinstance(parsed, dict):
        raise LLMServiceError("LLM JSON root must be an object.")
    return parsed


def _create_completion_with_retry(
    client: OpenAI,
    primary_model: str,
    messages: list[dict[str, str]],
    temperature: float,
):
    """Call chat completions with JSON mode fallback and transient 503 retry/fallback."""
    base_url = str(getattr(client, "base_url", "") or "")
    candidate_models = [primary_model]
    if "generativelanguage.googleapis.com" in base_url:
        for fallback in ("gemini-3-flash-preview", "gemini-flash-latest", "gemini-3.5-flash"):
            if fallback not in candidate_models:
                candidate_models.append(fallback)

    last_status_error: Exception | None = None
    for idx, model_name in enumerate(candidate_models):
        for retry in range(2):
            try:
                try:
                    return client.chat.completions.create(
                        model=model_name,
                        messages=messages,
                        temperature=temperature,
                        response_format={"type": "json_object"},
                    )
                except BadRequestError as exc:
                    if "response_format" in str(exc).lower():
                        return client.chat.completions.create(
                            model=model_name,
                            messages=messages,
                            temperature=temperature,
                        )
                    raise
            except APIStatusError as exc:
                if exc.status_code in {500, 502, 503}:
                    last_status_error = exc
                    if retry == 0:
                        time.sleep(0.8 * (idx + 1))
                        continue
                    break
                raise
    if last_status_error is not None:
        raise last_status_error
    raise LLMServiceError("LLM call failed unexpectedly.")


def _call_llm_json(
    system_prompt: str,
    user_prompt: str,
    schema_cls: type[BaseModel],
    temperature: float = 0.7,
) -> Any:
    """Invoke the configured LLM and validate structured JSON output against a Pydantic schema."""
    client, model = _get_client()
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]

    last_error: Exception | None = None
    for attempt in range(2):
        try:
            response = _create_completion_with_retry(client, model, messages, temperature)
        except AuthenticationError as exc:
            raise LLMServiceError(
                "LLM API authentication failed. Please verify your API key in backend/.env.",
                status_code=502,
            ) from exc
        except RateLimitError as exc:
            raise LLMServiceError(
                "LLM provider rate limit reached. Please wait a moment and try again.",
                status_code=429,
            ) from exc
        except APITimeoutError as exc:
            raise LLMServiceError(
                "LLM request timed out. Please try again.",
                status_code=504,
            ) from exc
        except APIConnectionError as exc:
            raise LLMServiceError(
                "Could not reach the configured LLM API endpoint. Check network and LLM_BASE_URL.",
                status_code=502,
            ) from exc
        except APIError as exc:
            raise LLMServiceError(
                f"LLM provider returned an error: {getattr(exc, 'message', str(exc))}",
                status_code=502,
            ) from exc

        content = (response.choices[0].message.content or "").strip() if response.choices else ""
        if not content:
            last_error = LLMServiceError("LLM returned an empty response.")
            continue

        try:
            data = _extract_json_payload(content)
            return schema_cls.model_validate(data)
        except (LLMServiceError, ValidationError) as exc:
            last_error = exc
            if attempt == 0:
                messages.append({"role": "assistant", "content": content})
                messages.append(
                    {
                        "role": "user",
                        "content": (
                            f"Your previous output failed JSON schema validation ({exc}). "
                            "Return ONLY a valid JSON object matching the exact requested keys."
                        ),
                    }
                )

    raise LLMServiceError(
        f"Failed to obtain valid structured JSON from LLM: {last_error}",
        status_code=502,
    )


def _normalize_question_key(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def generate_questions(
    role: str,
    interview_type: str,
    difficulty: str,
    count: int,
    existing_questions: list[str] | None = None,
) -> GeneratedQuestionsResponse:
    """Generate role-specific, difficulty-calibrated, non-repeating interview questions."""
    avoid_list = existing_questions or []
    seen_keys = {_normalize_question_key(q) for q in avoid_list}
    collected: list[GeneratedQuestionItem] = []

    system_prompt = (
        "You are an expert technical and behavioral interviewer. "
        "Generate realistic, engaging, non-repetitive interview questions tailored to the target role, "
        "interview type, and difficulty level. Return strictly valid JSON with no extra prose."
    )

    for _round in range(2):
        remaining = count - len(collected)
        if remaining <= 0:
            break

        already_asked = avoid_list + [item.question for item in collected]
        avoid_block = (
            "\nAvoid repeating or paraphrasing any of these already-used questions:\n- "
            + "\n- ".join(already_asked)
            if already_asked
            else ""
        )

        user_prompt = f"""Generate exactly {remaining} distinct interview questions for a mock interview.

Configuration:
- Target Job Role: {role}
- Interview Type: {interview_type}
- Difficulty Level: {difficulty}
{avoid_block}

Guidelines:
- Easy: focus on core fundamentals, clear definitions, and entry-level practical situations.
- Medium: focus on applied problem solving, debugging, trade-offs, and structured behavioral scenarios.
- Hard: focus on architecture/system design, edge cases, scaling, deep internals, and complex stakeholder situations.
- Include a realistic blend of conceptual and scenario-based questions appropriate for "{interview_type}".
- Ensure each question covers a distinct topic and does not repeat another question in the list.

Return JSON matching this exact structure:
{{
  "questions": [
    {{
      "question": "Full interview question text",
      "category": "Technical | Scenario | Behavioral | HR",
      "topic": "Short topic label",
      "expected_focus": "Brief note on what a strong answer covers"
    }}
  ]
}}"""

        batch: GeneratedQuestionsResponse = _call_llm_json(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            schema_cls=GeneratedQuestionsResponse,
            temperature=0.75,
        )

        for item in batch.questions:
            key = _normalize_question_key(item.question)
            if key and key not in seen_keys:
                seen_keys.add(key)
                collected.append(item)
                if len(collected) >= count:
                    break

    if not collected:
        raise LLMServiceError("LLM did not generate any valid interview questions.")

    return GeneratedQuestionsResponse(questions=collected[:count])


def evaluate_answer(
    question: str,
    answer: str,
    role: str,
    interview_type: str = "Technical Interview",
    difficulty: str = "Medium",
) -> AnswerEvaluation:
    """Evaluate a candidate's answer across 5 dimensions and return constructive feedback."""
    system_prompt = (
        "You are a supportive, fair, and rigorous interview coach. "
        "Evaluate the candidate's response constructively, highlighting what worked well, "
        "what is missing or inaccurate, and how they can improve. "
        "Never claim that a score guarantees real-world interview success. "
        "Return strictly valid JSON."
    )

    user_prompt = f"""Evaluate this mock interview answer.

Context:
- Role: {role}
- Interview Type: {interview_type}
- Difficulty: {difficulty}
- Question: {question}
- Candidate Answer: {answer}

Evaluate across these 5 dimensions (each scored 0 to 10, decimals allowed):
1. relevance
2. technical_correctness
3. clarity
4. completeness
5. communication_quality

Also provide:
- score: overall score out of 10 (consistent with the 5 dimension scores)
- verdict: one of "Strong" (>= 7.5), "Partially Correct" (4.5 to 7.4), or "Needs Improvement" (< 4.5)
- score_explanation: 2-3 supportive sentences explaining the score
- overall_feedback: concise, constructive summary feedback
- strengths: list of 2-4 specific strengths observed (or positive effort notes if brief)
- areas_for_improvement: list of 2-4 specific, actionable improvements
- suggested_better_answer: a clear, well-structured example of a stronger answer

Return JSON matching this exact structure:
{{
  "score": 7.5,
  "verdict": "Strong",
  "score_explanation": "...",
  "overall_feedback": "...",
  "dimensions": {{
    "relevance": 8.0,
    "technical_correctness": 7.5,
    "clarity": 7.5,
    "completeness": 7.0,
    "communication_quality": 8.0
  }},
  "strengths": ["...", "..."],
  "areas_for_improvement": ["...", "..."],
  "suggested_better_answer": "..."
}}"""

    evaluation: AnswerEvaluation = _call_llm_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        schema_cls=AnswerEvaluation,
        temperature=0.3,
    )

    evaluation.score = round(max(0.0, min(10.0, evaluation.score)), 1)
    if evaluation.score >= 7.5:
        evaluation.verdict = "Strong"
    elif evaluation.score >= 4.5:
        evaluation.verdict = "Partially Correct"
    else:
        evaluation.verdict = "Needs Improvement"
    return evaluation


def generate_followup(
    question: str,
    answer: str,
    role: str = "Software Developer",
    interview_type: str = "Technical Interview",
    difficulty: str = "Medium",
    existing_questions: list[str] | None = None,
) -> FollowupQuestionResponse:
    """Generate a relevant follow-up question based on the previous question and answer."""
    avoid_block = ""
    if existing_questions:
        avoid_block = "\nDo not repeat any of these questions already in the session:\n- " + "\n- ".join(
            existing_questions
        )

    system_prompt = (
        "You are an experienced interviewer conducting a live mock interview. "
        "Ask one natural, focused follow-up question that probes deeper into the candidate's "
        "answer, clarifies an assumption, or explores a realistic edge case. Return strictly valid JSON."
    )

    user_prompt = f"""Generate one relevant follow-up question based on the exchange below.

Context:
- Role: {role}
- Interview Type: {interview_type}
- Difficulty: {difficulty}
- Previous Question: {question}
- Candidate Answer: {answer}
{avoid_block}

Return JSON matching this exact structure:
{{
  "followup_question": "The follow-up question to ask next",
  "rationale": "Brief reason why this follow-up is helpful",
  "topic": "Short topic label"
}}"""

    return _call_llm_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        schema_cls=FollowupQuestionResponse,
        temperature=0.6,
    )


def generate_final_report(
    interview_history: list[dict[str, Any]],
    role: str = "",
    interview_type: str = "",
    difficulty: str = "",
) -> FinalReport:
    """Generate a comprehensive final performance report from the interview session history."""
    attempted = [item for item in interview_history if item.get("user_answer")]
    total_attempted = len(attempted)
    scores = [float(item["score"]) for item in attempted if item.get("score") is not None]
    avg_score = round(sum(scores) / len(scores), 1) if scores else 0.0

    correct_count = sum(1 for s in scores if s >= 7.5)
    partial_count = sum(1 for s in scores if 4.5 <= s < 7.5)
    needs_improvement_count = sum(1 for s in scores if s < 4.5)

    compact_history = [
        {
            "question": item.get("question_text") or item.get("question", ""),
            "topic": item.get("topic", "General"),
            "category": item.get("category", "General"),
            "user_answer": item.get("user_answer", ""),
            "score": item.get("score"),
            "strengths": (item.get("evaluation") or {}).get("strengths", []),
            "areas_for_improvement": (item.get("evaluation") or {}).get("areas_for_improvement", []),
        }
        for item in attempted
    ]

    system_prompt = (
        "You are an encouraging career and interview mentor. "
        "Synthesize the candidate's mock interview history into a clear, actionable, supportive "
        "performance report. Do not claim that scores guarantee real interview success. "
        "Return strictly valid JSON."
    )

    user_prompt = f"""Create a final mock interview performance report.

Session Metadata:
- Role: {role or 'Target Role'}
- Interview Type: {interview_type or 'Mock Interview'}
- Difficulty: {difficulty or 'Medium'}
- Total Questions Attempted: {total_attempted}
- Computed Average Score: {avg_score} / 10
- Strong Answers (>= 7.5): {correct_count}
- Partially Correct (4.5 - 7.4): {partial_count}
- Needs Improvement (< 4.5): {needs_improvement_count}

Interview History:
{json.dumps(compact_history, indent=2)}

Return JSON matching this exact structure:
{{
  "overall_score": {avg_score},
  "performance_level": "Interview Ready | Strong Progress | Developing | Needs Practice",
  "summary": "Supportive 3-4 sentence overall assessment",
  "total_questions_attempted": {total_attempted},
  "correct_answers": {correct_count},
  "partially_correct_answers": {partial_count},
  "needs_improvement_answers": {needs_improvement_count},
  "strong_areas": ["...", "..."],
  "weak_areas": ["...", "..."],
  "improvement_suggestions": ["...", "...", "..."],
  "recommended_topics": ["...", "...", "..."],
  "disclaimer": "{SUPPORTIVE_DISCLAIMER}"
}}"""

    report: FinalReport = _call_llm_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        schema_cls=FinalReport,
        temperature=0.4,
    )

    # Enforce deterministic metrics from actual recorded session history
    report.overall_score = avg_score
    report.total_questions_attempted = total_attempted
    report.correct_answers = correct_count
    report.partially_correct_answers = partial_count
    report.needs_improvement_answers = needs_improvement_count
    report.disclaimer = SUPPORTIVE_DISCLAIMER
    return report
