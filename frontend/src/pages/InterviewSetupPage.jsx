import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Brain,
  Briefcase,
  Code2,
  Cpu,
  Database,
  FileCode,
  Layers,
  Loader2,
  Play,
  Sparkles,
  Users,
} from "lucide-react";
import { api } from "../api/client";
import { LlmSetupBanner } from "../components/EvaluationCard";
import { useAuth } from "../context/AuthContext";

const ROLES = [
  { name: "Software Developer", icon: Code2, desc: "Algorithms, OOP, design & systems" },
  { name: "Web Developer", icon: Layers, desc: "Frontend, APIs, HTTP & web perf" },
  { name: "Python Developer", icon: FileCode, desc: "Python internals, backend & testing" },
  { name: "Java Developer", icon: Cpu, desc: "JVM, concurrency, Spring & OOP" },
  { name: "Data Scientist", icon: Database, desc: "Statistics, SQL, ML modeling & data" },
  { name: "AI/ML Engineer", icon: Brain, desc: "Deep learning, LLMs, MLOps & math" },
  { name: "HR", icon: Users, desc: "Culture, hiring, conflict & communication" },
  { name: "Custom Role", icon: Briefcase, desc: "Specify any custom job title" },
];

const INTERVIEW_TYPES = [
  {
    name: "Technical Interview",
    desc: "Core concepts, debugging, architecture, and practical problem solving.",
  },
  {
    name: "HR Interview",
    desc: "Career goals, motivation, workplace scenarios, and culture fit.",
  },
  {
    name: "Behavioral Interview",
    desc: "STAR-method past experiences, leadership, teamwork, and ownership.",
  },
  {
    name: "Mixed Interview",
    desc: "Balanced blend of technical depth, scenarios, and behavioral questions.",
  },
];

const DIFFICULTIES = [
  {
    name: "Easy",
    badge: "Foundational",
    desc: "Entry-level fundamentals, clear conceptual checks, and approachable scenarios.",
  },
  {
    name: "Medium",
    badge: "Applied",
    desc: "Real-world engineering trade-offs, debugging, and structured behavioral depth.",
  },
  {
    name: "Hard",
    badge: "Senior / Deep Dive",
    desc: "Architecture scaling, tricky edge cases, internals, and complex leadership.",
  },
];

const QUESTION_COUNTS = [5, 10, 15, 20];

export default function InterviewSetupPage() {
  const { user, health } = useAuth();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState(
    ROLES.some((r) => r.name === user?.target_role) ? user.target_role : "Software Developer"
  );
  const [customRole, setCustomRole] = useState("");
  const [interviewType, setInterviewType] = useState("Technical Interview");
  const [difficulty, setDifficulty] = useState("Medium");
  const [questionCount, setQuestionCount] = useState(5);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const effectiveRole = selectedRole === "Custom Role" ? customRole.trim() : selectedRole;

  const handleStart = async (e) => {
    e.preventDefault();
    if (selectedRole === "Custom Role" && effectiveRole.length < 2) {
      setError("Please enter a custom job role title (at least 2 characters).");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const session = await api.createInterview({
        role: effectiveRole,
        interview_type: interviewType,
        difficulty,
        question_count: questionCount,
      });
      navigate(`/interview/${session.id}`);
    } catch (err) {
      setError(err.message || "Failed to generate interview questions.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <LlmSetupBanner health={health} />

      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
          Configure Your Mock Interview
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Choose your role, format, difficulty, and question count. Our LLM will dynamically craft
          non-repeating questions tailored to your setup.
        </p>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleStart} className="space-y-8">
        {/* Step 1: Role */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-base font-bold text-slate-900">1. Select Job Role</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map(({ name, icon: Icon, desc }) => {
              const active = selectedRole === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedRole(name)}
                  className={`flex flex-col items-start rounded-xl border p-4 text-left transition ${
                    active
                      ? "border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${active ? "text-indigo-600" : "text-slate-500"}`}
                  />
                  <span className="mt-2.5 text-sm font-semibold text-slate-900">{name}</span>
                  <span className="mt-0.5 text-xs text-slate-500">{desc}</span>
                </button>
              );
            })}
          </div>

          {selectedRole === "Custom Role" && (
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Custom Role Title
              </label>
              <input
                type="text"
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                placeholder="e.g., DevOps Engineer, Product Manager, QA Automation Engineer"
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          )}
        </section>

        {/* Step 2: Interview Type */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-base font-bold text-slate-900">
            2. Select Interview Type
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {INTERVIEW_TYPES.map((t) => {
              const active = interviewType === t.name;
              return (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => setInterviewType(t.name)}
                  className={`rounded-xl border p-4 text-left transition ${
                    active
                      ? "border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900">{t.name}</div>
                  <div className="mt-1 text-xs text-slate-500">{t.desc}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 3: Difficulty & Count */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <h2 className="font-display text-base font-bold text-slate-900">
              3. Difficulty Level
            </h2>
            <div className="mt-4 space-y-3">
              {DIFFICULTIES.map((d) => {
                const active = difficulty === d.name;
                return (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => setDifficulty(d.name)}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                      active
                        ? "border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{d.name}</div>
                      <div className="mt-0.5 text-xs text-slate-500">{d.desc}</div>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      {d.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                4. Number of Questions
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                You can also request AI follow-up questions during the interview.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {QUESTION_COUNTS.map((cnt) => {
                  const active = questionCount === cnt;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setQuestionCount(cnt)}
                      className={`rounded-xl border py-4 text-center transition ${
                        active
                          ? "border-indigo-600 bg-indigo-50/70 text-indigo-700 ring-2 ring-indigo-600/20"
                          : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-display text-xl font-extrabold">{cnt}</div>
                      <div className="text-xs font-medium opacity-75">Questions</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Session Summary
              </div>
              <p className="mt-1">
                <strong>{effectiveRole || "Custom Role"}</strong> • {interviewType} •{" "}
                {difficulty} • {questionCount} questions
              </p>
            </div>
          </section>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating {questionCount} Tailored Questions...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Start Mock Interview
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
