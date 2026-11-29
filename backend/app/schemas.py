"""Pydantic request, response, and LLM validation schemas."""

from typing import Literal
from pydantic import BaseModel, Field, field_validator


# --- Auth & User Schemas ---

class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=6, max_length=128)
    target_role: str = Field(default="Software Developer", min_length=2, max_length=100)
    experience_level: str = Field(default="Fresher / Entry-Level", min_length=2, max_length=60)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please provide a valid email address.")
        return cleaned


class UserLoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    target_role: str
    experience_level: str
    created_at: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class UpdateProfileRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=100)
    target_role: str | None = Field(default=None, min_length=2, max_length=100)
    experience_level: str | None = Field(default=None, min_length=2, max_length=60)


# --- LLM Structured Output Schemas ---

class GeneratedQuestionItem(BaseModel):
    question: str = Field(..., min_length=10)
    category: str = Field(default="Technical")
    topic: str = Field(default="Core Concepts")
    expected_focus: str = Field(default="")


class GeneratedQuestionsResponse(BaseModel):
    questions: list[GeneratedQuestionItem] = Field(..., min_length=1)


class EvaluationDimensions(BaseModel):
    relevance: float = Field(..., ge=0, le=10)
    technical_correctness: float = Field(..., ge=0, le=10)
    clarity: float = Field(..., ge=0, le=10)
    completeness: float = Field(..., ge=0, le=10)
    communication_quality: float = Field(..., ge=0, le=10)


class AnswerEvaluation(BaseModel):
    score: float = Field(..., ge=0, le=10)
    verdict: Literal["Strong", "Partially Correct", "Needs Improvement"] = "Partially Correct"
    score_explanation: str = Field(..., min_length=5)
    overall_feedback: str = Field(..., min_length=5)
    dimensions: EvaluationDimensions
    strengths: list[str] = Field(default_factory=list)
    areas_for_improvement: list[str] = Field(default_factory=list)
    suggested_better_answer: str = Field(..., min_length=5)


class FollowupQuestionResponse(BaseModel):
    followup_question: str = Field(..., min_length=10)
    rationale: str = Field(default="")
    topic: str = Field(default="Follow-up")


class FinalReport(BaseModel):
    overall_score: float = Field(..., ge=0, le=10)
    performance_level: str = Field(default="Developing")
    summary: str = Field(..., min_length=10)
    total_questions_attempted: int = Field(..., ge=0)
    correct_answers: int = Field(..., ge=0)
    partially_correct_answers: int = Field(..., ge=0)
    needs_improvement_answers: int = Field(..., ge=0)
    strong_areas: list[str] = Field(default_factory=list)
    weak_areas: list[str] = Field(default_factory=list)
    improvement_suggestions: list[str] = Field(default_factory=list)
    recommended_topics: list[str] = Field(default_factory=list)
    disclaimer: str = Field(
        default=(
            "This AI-generated evaluation is designed to support your preparation with "
            "constructive practice feedback and does not guarantee actual interview outcomes."
        )
    )


# --- Interview API Schemas ---

ALLOWED_INTERVIEW_TYPES = {
    "Technical Interview",
    "HR Interview",
    "Behavioral Interview",
    "Mixed Interview",
}
ALLOWED_DIFFICULTIES = {"Easy", "Medium", "Hard"}
ALLOWED_QUESTION_COUNTS = {5, 10, 15, 20}


class InterviewCreateRequest(BaseModel):
    role: str = Field(..., min_length=2, max_length=100)
    interview_type: str
    difficulty: str
    question_count: int

    @field_validator("role")
    @classmethod
    def clean_role(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Please provide a valid job role.")
        return cleaned

    @field_validator("interview_type")
    @classmethod
    def validate_type(cls, value: str) -> str:
        if value not in ALLOWED_INTERVIEW_TYPES:
            raise ValueError(f"Interview type must be one of {sorted(ALLOWED_INTERVIEW_TYPES)}")
        return value

    @field_validator("difficulty")
    @classmethod
    def validate_difficulty(cls, value: str) -> str:
        if value not in ALLOWED_DIFFICULTIES:
            raise ValueError(f"Difficulty must be one of {sorted(ALLOWED_DIFFICULTIES)}")
        return value

    @field_validator("question_count")
    @classmethod
    def validate_count(cls, value: int) -> int:
        if value not in ALLOWED_QUESTION_COUNTS:
            raise ValueError("Question count must be 5, 10, 15, or 20.")
        return value


class SubmitAnswerRequest(BaseModel):
    question_id: int
    answer: str = Field(..., min_length=1, max_length=8000)

    @field_validator("answer")
    @classmethod
    def clean_answer(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Answer cannot be empty.")
        return cleaned


class FollowupRequest(BaseModel):
    question_id: int


class SkipQuestionRequest(BaseModel):
    question_id: int


class InterviewQuestionResponse(BaseModel):
    id: int
    order_index: int
    question_text: str
    category: str
    topic: str
    is_followup: bool
    parent_question_id: int | None
    user_answer: str | None
    skipped: bool
    score: float | None
    evaluation: AnswerEvaluation | None
    answered_at: str | None


class InterviewSessionResponse(BaseModel):
    id: int
    role: str
    interview_type: str
    difficulty: str
    total_questions: int
    session_question_count: int
    status: str
    current_question_index: int
    overall_score: float | None
    report: FinalReport | None
    created_at: str
    completed_at: str | None
    questions: list[InterviewQuestionResponse]


class InterviewSummaryItem(BaseModel):
    id: int
    role: str
    interview_type: str
    difficulty: str
    total_questions: int
    session_question_count: int
    answered_count: int
    status: str
    overall_score: float | None
    created_at: str
    completed_at: str | None


class AnalyticsOverviewResponse(BaseModel):
    total_sessions: int
    completed_sessions: int
    in_progress_sessions: int
    total_questions_answered: int
    average_score: float | None
    best_score: float | None
    score_trend: list[dict]
    role_breakdown: list[dict]
    difficulty_breakdown: list[dict]
    dimension_averages: dict[str, float]
    recent_sessions: list[InterviewSummaryItem]
