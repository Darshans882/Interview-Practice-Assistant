import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Flag,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  Send,
  SkipForward,
  Sparkles,
} from "lucide-react";
import { api } from "../api/client";
import EvaluationCard from "../components/EvaluationCard";

export default function LiveInterviewPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answerText, setAnswerText] = useState("");
  const [followupRationale, setFollowupRationale] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [followupLoading, setFollowupLoading] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getInterview(sessionId)
      .then((data) => {
        setSession(data);
        const idx = Math.min(
          data.current_question_index || 0,
          Math.max(0, data.questions.length - 1)
        );
        setActiveIndex(idx);
        setAnswerText(data.questions[idx]?.user_answer || "");
      })
      .catch((err) => setError(err.message || "Could not load interview session."))
      .finally(() => setLoading(false));
  }, [sessionId]);

  const currentQuestion = session?.questions?.[activeIndex] || null;
  const answeredCount = session
    ? session.questions.filter((q) => Boolean(q.user_answer)).length
    : 0;
  const totalCount = session?.questions?.length || 0;
  const progressPct = totalCount > 0 ? Math.round(((activeIndex + 1) / totalCount) * 100) : 0;

  const selectQuestionIndex = async (newIdx) => {
    if (!session || newIdx < 0 || newIdx >= session.questions.length) return;
    setError("");
    setFollowupRationale("");
    setActiveIndex(newIdx);
    setAnswerText(session.questions[newIdx]?.user_answer || "");
    if (session.status === "in_progress") {
      try {
        await api.advanceQuestion(session.id, newIdx);
      } catch {
        // Non-critical persistence failure
      }
    }
  };

  const handleSubmitAnswer = async (e) => {
    e?.preventDefault();
    if (!currentQuestion || !answerText.trim()) {
      setError("Please type your answer before submitting.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const res = await api.submitAnswer(session.id, {
        question_id: currentQuestion.id,
        answer: answerText.trim(),
      });
      setSession(res.session);
    } catch (err) {
      setError(err.message || "Failed to evaluate answer. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = async () => {
    if (!currentQuestion) return;
    setError("");
    setSubmitting(true);
    try {
      const updated = await api.skipQuestion(session.id, currentQuestion.id);
      setSession(updated);
      const nextIdx = Math.min(activeIndex + 1, updated.questions.length - 1);
      setActiveIndex(nextIdx);
      setAnswerText(updated.questions[nextIdx]?.user_answer || "");
      setFollowupRationale("");
    } catch (err) {
      setError(err.message || "Could not skip question.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFollowup = async () => {
    if (!currentQuestion) return;
    setError("");
    setFollowupLoading(true);
    try {
      const res = await api.requestFollowup(session.id, currentQuestion.id);
      setSession(res.session);
      const newIdx = res.session.questions.findIndex(
        (q) => q.id === res.followup_question.id
      );
      const targetIdx = newIdx >= 0 ? newIdx : activeIndex + 1;
      setActiveIndex(targetIdx);
      setAnswerText("");
      setFollowupRationale(res.rationale || "");
    } catch (err) {
      setError(err.message || "Could not generate follow-up question.");
    } finally {
      setFollowupLoading(false);
    }
  };

  const handleFinish = async () => {
    if (answeredCount === 0) {
      setError("Please answer at least one question before finishing the interview.");
      return;
    }
    setError("");
    setFinishing(true);
    try {
      await api.finishInterview(session.id);
      navigate(`/reports/${session.id}`);
    } catch (err) {
      setError(err.message || "Failed to generate final report.");
      setFinishing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-sm text-rose-600">{error || "Interview session not found."}</p>
        <Link to="/dashboard" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const isCompleted = session.status === "completed";
  const hasNext = activeIndex < totalCount - 1;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
                {session.role}
              </h1>
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {session.interview_type}
              </span>
              <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {session.difficulty}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Question {activeIndex + 1} of {totalCount} • {answeredCount} answered
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {isCompleted ? (
              <Link
                to={`/reports/${session.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                View Final Report
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                disabled={finishing || answeredCount === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {finishing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Flag className="h-3.5 w-3.5" />
                )}
                {finishing ? "Generating Report..." : "Finish Interview"}
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Question Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {session.questions.map((q, idx) => {
            const isActive = idx === activeIndex;
            const isAnswered = Boolean(q.user_answer);
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => selectQuestionIndex(idx)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : isAnswered
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
                    : q.skipped
                    ? "bg-slate-100 text-slate-400 hover:bg-slate-200"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {q.is_followup ? `Q${idx + 1} (FU)` : `Q${idx + 1}`}
                {isAnswered && !isActive && <CheckCircle2 className="h-3 w-3" />}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Question Card */}
      {currentQuestion && (
        <div className="mt-6 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  <HelpCircle className="h-3.5 w-3.5" />
                  {currentQuestion.category}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {currentQuestion.topic}
                </span>
                {currentQuestion.is_followup && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
                    <Sparkles className="h-3 w-3" />
                    Contextual Follow-up
                  </span>
                )}
              </div>
              {currentQuestion.evaluation && (
                <Link
                  to={`/interview/${session.id}/feedback/${currentQuestion.id}`}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Open Detailed Feedback View →
                </Link>
              )}
            </div>

            {followupRationale && currentQuestion.is_followup && (
              <p className="mt-3 rounded-lg bg-violet-50 px-3.5 py-2 text-xs text-violet-800">
                <strong>Why this follow-up:</strong> {followupRationale}
              </p>
            )}

            <h2 className="mt-4 font-display text-xl font-bold leading-snug text-slate-900 sm:text-2xl">
              {currentQuestion.question_text}
            </h2>

            {/* Answer Form */}
            <form onSubmit={handleSubmitAnswer} className="mt-6 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Your Answer
                  </label>
                  <span className="text-xs text-slate-400">
                    {answerText.trim() ? answerText.trim().split(/\s+/).length : 0} words
                  </span>
                </div>
                <textarea
                  rows={6}
                  disabled={isCompleted || submitting}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !isCompleted) {
                      handleSubmitAnswer();
                    }
                  }}
                  placeholder="Structure your answer clearly. Mention key concepts, trade-offs, or concrete examples..."
                  className="w-full rounded-xl border border-slate-300 p-4 text-sm leading-relaxed text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                />
                {!isCompleted && (
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Tip: Press <kbd className="rounded border border-slate-300 px-1">Ctrl</kbd> +{" "}
                    <kbd className="rounded border border-slate-300 px-1">Enter</kbd> to submit for
                    AI evaluation.
                  </p>
                )}
              </div>

              {!isCompleted && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={submitting || !answerText.trim()}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      {currentQuestion.evaluation ? "Re-evaluate Answer" : "Submit Answer"}
                    </button>

                    {!currentQuestion.user_answer && hasNext && (
                      <button
                        type="button"
                        onClick={handleSkip}
                        disabled={submitting}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <SkipForward className="h-4 w-4" />
                        Skip
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {currentQuestion.user_answer && (
                      <button
                        type="button"
                        onClick={handleFollowup}
                        disabled={followupLoading}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50"
                      >
                        {followupLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <MessageSquarePlus className="h-4 w-4" />
                        )}
                        {followupLoading ? "Crafting Follow-up..." : "Ask Follow-up Question"}
                      </button>
                    )}

                    {hasNext ? (
                      <button
                        type="button"
                        onClick={() => selectQuestionIndex(activeIndex + 1)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                      >
                        Next Question
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleFinish}
                        disabled={finishing || answeredCount === 0}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {finishing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Flag className="h-4 w-4" />
                        )}
                        Finish & View Report
                      </button>
                    )}
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* Inline Answer Feedback */}
          {currentQuestion.evaluation && (
            <EvaluationCard evaluation={currentQuestion.evaluation} />
          )}
        </div>
      )}
    </div>
  );
}
