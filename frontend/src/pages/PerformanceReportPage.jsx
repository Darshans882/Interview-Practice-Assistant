import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Info,
  Lightbulb,
  Loader2,
  MessageSquare,
  PlayCircle,
  TrendingUp,
} from "lucide-react";
import { api } from "../api/client";

export default function PerformanceReportPage() {
  const { sessionId } = useParams();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getInterview(sessionId)
      .then(setSession)
      .catch((err) => setError(err.message || "Failed to load performance report."))
      .finally(() => setLoading(false));
  }, [sessionId]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!session || !session.report) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-sm text-rose-600">
          {error || "This interview report is not available yet."}
        </p>
        {session && session.status === "in_progress" && (
          <Link
            to={`/interview/${session.id}`}
            className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Resume Interview
          </Link>
        )}
      </div>
    );
  }

  const { report } = session;
  const scoreRingColor =
    report.overall_score >= 7.5
      ? "border-emerald-500 text-emerald-700 bg-emerald-50"
      : report.overall_score >= 4.5
      ? "border-amber-500 text-amber-700 bg-amber-50"
      : "border-rose-500 text-rose-700 bg-rose-50";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Summary */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
              <Award className="h-4 w-4" />
              Final Performance Report
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-700">
                {report.performance_level}
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              {session.role} — {session.interview_type}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Difficulty: {session.difficulty} • Completed{" "}
              {session.completed_at
                ? new Date(session.completed_at).toLocaleString()
                : new Date(session.created_at).toLocaleString()}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-slate-700">{report.summary}</p>
          </div>

          <div
            className={`flex h-32 w-32 shrink-0 flex-col items-center justify-center rounded-full border-4 ${scoreRingColor}`}
          >
            <span className="font-display text-3xl font-extrabold leading-none">
              {report.overall_score.toFixed(1)}
            </span>
            <span className="mt-1 text-xs font-semibold uppercase tracking-wider opacity-80">
              out of 10
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          <Link
            to={`/interview/${session.id}/feedback`}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <MessageSquare className="h-4 w-4" />
            Review Question-by-Question Feedback
          </Link>
          <Link
            to="/setup"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <PlayCircle className="h-4 w-4" />
            Practice Another Session
          </Link>
          <Link
            to="/analytics"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BarChart3 className="h-4 w-4" />
            View Progress Analytics
          </Link>
        </div>
      </div>

      {/* Attempted Breakdown */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricBox
          label="Questions Attempted"
          value={report.total_questions_attempted}
          tone="slate"
        />
        <MetricBox
          label="Strong / Correct"
          value={report.correct_answers}
          tone="emerald"
        />
        <MetricBox
          label="Partially Correct"
          value={report.partially_correct_answers}
          tone="amber"
        />
        <MetricBox
          label="Needs Improvement"
          value={report.needs_improvement_answers}
          tone="rose"
        />
      </div>

      {/* Strengths & Weaknesses */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-base font-bold text-emerald-800">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Strong Areas
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
            {report.strong_areas.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 rounded-xl bg-emerald-50/60 p-3">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-base font-bold text-amber-800">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            Areas Needing Focus
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
            {report.weak_areas.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 rounded-xl bg-amber-50/60 p-3">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Suggestions & Topics */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Lightbulb className="h-5 w-5 text-indigo-600" />
            Actionable Improvement Suggestions
          </div>
          <ul className="mt-4 space-y-3 text-sm text-slate-700">
            {report.improvement_suggestions.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                  {idx + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <BookOpen className="h-5 w-5 text-violet-600" />
            Recommended Topics to Study
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {report.recommended_topics.map((topic, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-semibold text-indigo-800"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                {topic}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <span>{report.disclaimer}</span>
      </div>
    </div>
  );
}

function MetricBox({ label, value, tone }) {
  const tones = {
    slate: "border-slate-200 bg-white text-slate-900",
    emerald: "border-emerald-200 bg-emerald-50/40 text-emerald-800",
    amber: "border-amber-200 bg-amber-50/40 text-amber-800",
    rose: "border-rose-200 bg-rose-50/40 text-rose-800",
  };
  return (
    <div className={`rounded-2xl border p-5 shadow-sm ${tones[tone]}`}>
      <div className="text-xs font-semibold uppercase tracking-wider opacity-75">{label}</div>
      <div className="mt-2 font-display text-3xl font-extrabold">{value}</div>
    </div>
  );
}
