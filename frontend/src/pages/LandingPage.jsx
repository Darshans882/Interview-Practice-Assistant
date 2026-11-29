import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  {
    icon: BrainCircuit,
    title: "Dynamic LLM Question Engine",
    description:
      "Every session generates tailored technical, behavioral, and scenario questions aligned with your target role and difficulty—never recycled static lists.",
  },
  {
    icon: MessageSquareText,
    title: "Contextual Follow-up Probing",
    description:
      "The AI interviewer adapts to what you actually wrote, asking realistic follow-up questions that test depth and edge-case thinking.",
  },
  {
    icon: Target,
    title: "5-Dimension Answer Coaching",
    description:
      "Receive instant scores out of 10 across relevance, technical accuracy, clarity, completeness, and communication—plus a suggested model answer.",
  },
  {
    icon: BarChart3,
    title: "Progress & Readiness Analytics",
    description:
      "Track score trends over time, inspect topic-by-topic strengths and gaps, and revisit every past interview report anytime.",
  },
];

const ROLES = [
  "Software Developer",
  "Web Developer",
  "Python Developer",
  "Java Developer",
  "Data Scientist",
  "AI/ML Engineer",
  "HR & People Ops",
  "Custom Role",
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="bg-gradient-to-b from-slate-50 via-white to-slate-50">
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Realistic Mock Interviews
            </div>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.1]">
              Practice Real Interviews.{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                Get Honest AI Coaching.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
              Built for students, freshers, and job seekers. Simulate technical, HR, and behavioral
              interviews tailored to your target role, receive constructive rubric-based feedback,
              and watch your confidence grow across sessions.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to={user ? "/setup" : "/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700"
              >
                {user ? "Start New Mock Interview" : "Create Free Account"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={user ? "/dashboard" : "/login"}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {user ? "Open Dashboard" : "Sign In"}
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Dynamic LLM questions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Instant 10-point evaluation
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Full session history & charts
              </span>
            </div>
          </div>

          {/* Preview Mock Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                    Live Session Preview
                  </span>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Python Developer • Medium
                  </h3>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  8.4 / 10
                </span>
              </div>
              <div className="mt-4 space-y-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold text-slate-500">Question 2 of 5 • Scenario</div>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    Your FastAPI endpoint slows down under concurrent database reads. How would you
                    diagnose and resolve the bottleneck?
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Technical Correctness</span>
                    <span className="font-bold text-slate-900">8.5 / 10</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full w-[85%] rounded-full bg-indigo-600" />
                  </div>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Communication & Clarity</span>
                    <span className="font-bold text-slate-900">8.0 / 10</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full w-[80%] rounded-full bg-emerald-500" />
                  </div>
                </div>
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 text-xs leading-relaxed text-indigo-900">
                  <strong>Coach Tip:</strong> Great mention of connection pooling and indexes. Next
                  time, add how you would measure query plans with <code className="font-mono">EXPLAIN ANALYZE</code>.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Roles Strip */}
      <section className="border-y border-slate-200/80 bg-white py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-slate-400">
            Tailored Preparation Across Roles
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {ROLES.map((role) => (
              <span
                key={role}
                className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700"
              >
                {role}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-display text-3xl font-bold text-slate-900">
            Everything You Need to Prepare With Confidence
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600">
            Structured mock interviews backed by real LLM reasoning, persistent session tracking,
            and supportive coaching feedback.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-bold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-xs text-slate-500 shadow-sm">
          <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
          <span>
            Note: PrepPulse AI provides supportive, rubric-driven practice feedback to help you
            learn and improve—scores do not guarantee real-world interview outcomes.
          </span>
        </div>
      </section>
    </div>
  );
}
