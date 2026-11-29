import { AlertTriangle, CheckCircle2, Info, Sparkles, TrendingUp } from "lucide-react";

const DIMENSION_LABELS = [
  { key: "relevance", label: "Relevance" },
  { key: "technical_correctness", label: "Technical Correctness" },
  { key: "clarity", label: "Clarity" },
  { key: "completeness", label: "Completeness" },
  { key: "communication_quality", label: "Communication" },
];

export function getVerdictBadgeClasses(verdict) {
  if (verdict === "Strong") {
    return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20";
  }
  if (verdict === "Needs Improvement") {
    return "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20";
  }
  return "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20";
}

export default function EvaluationCard({ evaluation, compact = false }) {
  if (!evaluation) return null;

  const scoreColor =
    evaluation.score >= 7.5
      ? "text-emerald-600 bg-emerald-50 ring-emerald-600/20"
      : evaluation.score >= 4.5
      ? "text-amber-600 bg-amber-50 ring-amber-600/20"
      : "text-rose-600 bg-rose-50 ring-rose-600/20";

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
              AI Answer Evaluation
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${getVerdictBadgeClasses(
                evaluation.verdict
              )}`}
            >
              {evaluation.verdict}
            </span>
          </div>
          <p className="text-sm text-slate-600">{evaluation.score_explanation}</p>
        </div>

        <div
          className={`flex flex-col items-center justify-center rounded-2xl px-4 py-2.5 ring-1 ${scoreColor}`}
        >
          <span className="font-display text-2xl font-extrabold leading-none">
            {evaluation.score.toFixed(1)}
          </span>
          <span className="mt-1 text-[11px] font-semibold uppercase tracking-wide opacity-80">
            out of 10
          </span>
        </div>
      </div>

      <div className="rounded-xl bg-slate-50 p-4">
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Overall Coaching Feedback
        </h4>
        <p className="text-sm leading-relaxed text-slate-700">{evaluation.overall_feedback}</p>
      </div>

      <div>
        <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          5-Dimension Rubric Breakdown
        </h4>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {DIMENSION_LABELS.map(({ key, label }) => {
            const val = Number(evaluation.dimensions?.[key] ?? 0);
            const pct = Math.min(100, Math.max(0, (val / 10) * 100));
            return (
              <div key={key} className="rounded-xl border border-slate-200/80 p-3">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>{label}</span>
                  <span className="font-bold text-slate-900">{val.toFixed(1)}</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={`grid gap-4 ${compact ? "md:grid-cols-2" : "lg:grid-cols-2"}`}>
        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Strengths
          </div>
          <ul className="space-y-1.5 text-sm text-slate-700">
            {evaluation.strengths?.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-800">
            <TrendingUp className="h-4 w-4 text-amber-600" />
            Areas for Improvement
          </div>
          <ul className="space-y-1.5 text-sm text-slate-700">
            {evaluation.areas_for_improvement?.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-4">
        <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-indigo-900">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          Suggested Stronger Answer
        </div>
        <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {evaluation.suggested_better_answer}
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span>
          Practice feedback is AI-generated to guide improvement and does not guarantee actual
          interview outcomes.
        </span>
      </div>
    </div>
  );
}

export function LlmSetupBanner({ health }) {
  if (!health || health.llm_configured) return null;
  return (
    <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
      <div>
        <p className="font-semibold">LLM API Key Required for Live Mock Interviews</p>
        <p className="mt-1 text-amber-800">
          No LLM API key is currently detected in <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">backend/.env</code>.
          Copy <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">backend/.env.example</code> to{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">backend/.env</code>, add your{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">LLM_API_KEY</code> (OpenAI, Gemini, Groq, etc.),
          and restart the backend server to generate questions and evaluate answers.
        </p>
      </div>
    </div>
  );
}
