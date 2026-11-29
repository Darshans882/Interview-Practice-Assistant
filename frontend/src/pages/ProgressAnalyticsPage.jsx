import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Loader2, PlayCircle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";

export default function ProgressAnalyticsPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getAnalyticsOverview()
      .then(setOverview)
      .catch((err) => setError(err.message || "Failed to load analytics."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  const dimensionData = overview
    ? [
        { metric: "Relevance", score: overview.dimension_averages.relevance || 0 },
        { metric: "Technical", score: overview.dimension_averages.technical_correctness || 0 },
        { metric: "Clarity", score: overview.dimension_averages.clarity || 0 },
        { metric: "Completeness", score: overview.dimension_averages.completeness || 0 },
        { metric: "Communication", score: overview.dimension_averages.communication_quality || 0 },
      ]
    : [];

  const hasData = (overview?.completed_sessions || 0) > 0 || (overview?.total_questions_answered || 0) > 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Progress Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Visualize score trends, skill dimensions, and performance across roles and difficulty levels.
          </p>
        </div>
        <Link
          to="/setup"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <PlayCircle className="h-4 w-4" />
          New Practice Session
        </Link>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!hasData ? (
        <div className="mt-8 flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <BarChart3 className="h-10 w-10 text-slate-400" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
            No Analytics Data Yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Answer questions and complete mock interviews to see your progression charts and
            5-dimension skill breakdown.
          </p>
          <Link
            to="/setup"
            className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Start Your First Mock Interview
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Score Trend Line Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <h2 className="font-display text-base font-bold text-slate-900">
              Score Progression Over Time
            </h2>
            <p className="text-xs text-slate-500">
              Overall score (out of 10) across completed interviews
            </p>
            <div className="mt-4 h-72 w-full">
              {overview.score_trend.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={overview.score_trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#4f46e5"
                      strokeWidth={3}
                      dot={{ r: 5, fill: "#4f46e5" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Complete at least one session to view score trend.
                </div>
              )}
            </div>
          </div>

          {/* 5-Dimension Radar Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900">
              5-Dimension Skill Profile
            </h2>
            <p className="text-xs text-slate-500">
              Average scores across all evaluated answers
            </p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={dimensionData}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: "#475569" }} />
                  <PolarRadiusAxis angle={30} domain={[0, 10]} tick={{ fontSize: 10 }} />
                  <Radar
                    name="Average Score"
                    dataKey="score"
                    stroke="#4f46e5"
                    fill="#6366f1"
                    fillOpacity={0.35}
                  />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Average by Role */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-6">
            <h2 className="font-display text-base font-bold text-slate-900">
              Performance by Job Role
            </h2>
            <div className="mt-4 h-64 w-full">
              {overview.role_breakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.role_breakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="role" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: "#64748b" }} />
                    <Tooltip />
                    <Bar dataKey="average_score" name="Avg Score" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  No completed role data yet.
                </div>
              )}
            </div>
          </div>

          {/* Average by Difficulty */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-6">
            <h2 className="font-display text-base font-bold text-slate-900">
              Performance by Difficulty
            </h2>
            <div className="mt-4 h-64 w-full">
              {overview.difficulty_breakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.difficulty_breakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="difficulty" tick={{ fontSize: 12, fill: "#64748b" }} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: "#64748b" }} />
                    <Tooltip />
                    <Bar dataKey="average_score" name="Avg Score" fill="#10b981" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  No completed difficulty data yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
