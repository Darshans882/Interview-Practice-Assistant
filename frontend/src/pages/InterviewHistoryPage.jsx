import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  FileBarChart2,
  Loader2,
  MessageSquare,
  PlayCircle,
  Search,
  Trash2,
} from "lucide-react";
import { api } from "../api/client";

export default function InterviewHistoryPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");

  useEffect(() => {
    api
      .listInterviews()
      .then(setSessions)
      .catch((err) => setError(err.message || "Could not load interview history."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return sessions.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (difficultyFilter !== "all" && s.difficulty !== difficultyFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          s.role.toLowerCase().includes(q) || s.interview_type.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sessions, statusFilter, difficultyFilter, query]);

  const handleDelete = async (id) => {
    try {
      await api.deleteInterview(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err.message || "Failed to delete session.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Interview History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review past mock interviews, revisit detailed feedback, or resume unfinished sessions.
          </p>
        </div>
        <Link
          to="/setup"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <PlayCircle className="h-4 w-4" />
          New Interview
        </Link>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by role or interview type..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="in_progress">In Progress</option>
        </select>
        <select
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="all">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-sm font-medium text-slate-700">No matching interview sessions found.</p>
          <Link
            to="/setup"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Start Mock Interview
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-bold text-slate-900">{s.role}</h3>
                  <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {s.interview_type}
                  </span>
                  <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {s.difficulty}
                  </span>
                  {s.status === "completed" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Completed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                      <Clock className="h-3 w-3" />
                      In Progress
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Started {new Date(s.created_at).toLocaleString()} • {s.answered_count} of{" "}
                  {s.session_question_count} questions answered
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {s.overall_score !== null && s.overall_score !== undefined && (
                  <div className="rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-extrabold text-slate-900">
                    {s.overall_score.toFixed(1)} <span className="text-xs font-normal">/ 10</span>
                  </div>
                )}

                {s.status === "completed" ? (
                  <>
                    <Link
                      to={`/reports/${s.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <FileBarChart2 className="h-3.5 w-3.5" />
                      Report
                    </Link>
                    <Link
                      to={`/interview/${s.id}/feedback`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Answers & Feedback
                    </Link>
                  </>
                ) : (
                  <Link
                    to={`/interview/${s.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    Resume
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  title="Delete session"
                  className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
