import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronLeft, Loader2, MessageSquare } from "lucide-react";
import { api } from "../api/client";
import EvaluationCard from "../components/EvaluationCard";

export default function AnswerFeedbackPage() {
  const { sessionId, questionId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getInterview(sessionId)
      .then(setSession)
      .catch((err) => setError(err.message || "Failed to load answer feedback."))
      .finally(() => setLoading(false));
  }, [sessionId]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-sm text-rose-600">{error || "Session not found."}</p>
      </div>
    );
  }

  const evaluatedQuestions = session.questions.filter((q) => q.evaluation);
  const activeIdx = questionId
    ? Math.max(
        0,
        session.questions.findIndex((q) => String(q.id) === String(questionId))
      )
    : Math.max(
        0,
        session.questions.findIndex((q) => Boolean(q.evaluation))
      );

  const currentQ = session.questions[activeIdx];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to={session.status === "completed" ? `/reports/${session.id}` : `/interview/${session.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
          >
            <ChevronLeft className="h-4 w-4" />
            {session.status === "completed" ? "Back to Performance Report" : "Back to Live Interview"}
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
            Answer Feedback Review
          </h1>
          <p className="text-sm text-slate-500">
            {session.role} • {session.interview_type} • {session.difficulty} (
            {evaluatedQuestions.length} evaluated)
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {session.questions.map((q, idx) => (
            <button
              key={q.id}
              type="button"
              onClick={() => navigate(`/interview/${session.id}/feedback/${q.id}`)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                idx === activeIdx
                  ? "bg-indigo-600 text-white"
                  : q.evaluation
                  ? "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                  : "bg-slate-100 text-slate-400"
              }`}
            >
              Q{idx + 1}
              {q.score !== null && q.score !== undefined ? ` (${q.score})` : ""}
            </button>
          ))}
        </div>
      </div>

      {currentQ ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600">
              <span>Question {activeIdx + 1}</span>
              <span>•</span>
              <span>{currentQ.category}</span>
              <span>•</span>
              <span>{currentQ.topic}</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
              {currentQ.question_text}
            </h2>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <MessageSquare className="h-3.5 w-3.5" />
                Your Submitted Response
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">
                {currentQ.user_answer || (currentQ.skipped ? "Question was skipped." : "Not answered yet.")}
              </p>
            </div>
          </div>

          {currentQ.evaluation ? (
            <EvaluationCard evaluation={currentQ.evaluation} />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No AI evaluation recorded for this question yet.
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() =>
                navigate(`/interview/${session.id}/feedback/${session.questions[activeIdx - 1].id}`)
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Previous Question
            </button>
            <button
              type="button"
              disabled={activeIdx >= session.questions.length - 1}
              onClick={() =>
                navigate(`/interview/${session.id}/feedback/${session.questions[activeIdx + 1].id}`)
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
            >
              Next Question
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500">No questions found in this session.</p>
      )}
    </div>
  );
}
