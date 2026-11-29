import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  PlayCircle,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import { LlmSetupBanner } from "../components/EvaluationCard";
import { useAuth } from "../context/AuthContext";

export default function DashboardPage() {
  const { user, health } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getAnalyticsOverview()
      .then(setOverview)
      .catch((err) => setError(err.message || "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <LlmSetupBanner health={health} />

      {/* Welcome Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Welcome back, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Target Role: <span className="font-medium text-slate-700">{user?.target_role}</span> •{" "}
            <span>{user?.experience_level}</span>
          </p>
        </div>
        <Link
          to="/setup"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <PlayCircle className="h-4 w-4" />
          Start New Interview
        </Link>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={FileText}
          label="Completed Sessions"
          value={overview?.completed_sessions ?? 0}
          subtext={`${overview?.in_progress_sessions ?? 0} in progress`}
          accent="indigo"
        />
        <StatCard
          icon={TrendingUp}
          label="Average Score"
          value={
            overview?.average_score !== null && overview?.average_score !== undefined
              ? `${overview.average_score} / 10`
              : "—"
          }
          subtext="Across completed sessions"
          accent="emerald"
        />
        <StatCard
          icon={Award}
          label="Best Score"
          value={
            overview?.best_score !== null && overview?.best_score !== undefined
              ? `${overview.best_score} / 10`
              : "—"
          }
          subtext="Personal best performance"
          accent="amber"
        />
        <StatCard
          icon={MessageSquare}
          label="Questions Answered"
          value={overview?.total_questions_answered ?? 0}
          subtext="Evaluated with AI feedback"
          accent="violet"
        />
      </div>

      {/* Main Grid: Trend + Quick Actions */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Performance Trend
              </h2>
              <p className="text-xs text-slate-500">
                Score progression across your completed mock interviews
              </p>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
            >
              Full Analytics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {overview?.score_trend?.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overview.score_trend}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#64748b" }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: "#64748b" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      borderColor: "#e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    fill="url(#scoreGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-center">
              <BarChart3 className="h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No completed interviews yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Complete your first mock interview to unlock your score progression chart.
              </p>
              <Link
                to="/setup"
                className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Start First Session
              </Link>
            </div>
          )}
        </div>

        {/* Practice Guide Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-violet-700 p-6 text-white shadow-sm lg:col-span-4">
          <div>
            <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              Recommended Next Step
            </span>
            <h2 className="mt-4 font-display text-xl font-bold">
              Ready for a fresh mock session?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-indigo-100">
              Configure your role, interview type, and difficulty. Our LLM coach will generate
              targeted questions, probe with follow-ups, and deliver a complete report.
            </p>
          </div>
          <div className="mt-6 space-y-2.5">
            <Link
              to="/setup"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
            >
              Configure Interview
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/history"
              className="flex w-full items-center justify-center rounded-xl border border-white/25 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
            >
              Review Past Sessions
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Sessions */}
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">Recent Sessions</h2>
          <Link to="/history" className="text-xs font-semibold text-indigo-600 hover:underline">
            View All History
          </Link>
        </div>

        {overview?.recent_sessions?.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {overview.recent_sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{s.role}</span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {s.interview_type}
                    </span>
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                      {s.difficulty}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {new Date(s.created_at).toLocaleDateString()}
                    </span>
                    <span>
                      {s.answered_count} / {s.session_question_count} answered
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {s.status === "completed" ? (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {s.overall_score !== null ? `${s.overall_score} / 10` : "Done"}
                      </span>
                      <Link
                        to={`/reports/${s.id}`}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View Report
                      </Link>
                    </>
                  ) : (
                    <Link
                      to={`/interview/${s.id}`}
                      className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Resume
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-slate-500">
            No interview sessions yet. Click "Start New Interview" above to begin!
          </p>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, subtext, accent }) {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    violet: "bg-violet-50 text-violet-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${colors[accent]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 font-display text-2xl font-extrabold text-slate-900">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{subtext}</div>
    </div>
  );
}
