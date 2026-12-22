import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Compass, X } from "lucide-react";
import { useAuth } from "../lib/auth";

const TOUR_STEPS = [
  {
    title: "1. Welcome to DocuMind",
    route: "/",
    description:
      "DocuMind is an Enterprise Knowledge Intelligence platform built for Nexora Technologies Pvt. Ltd. It lets employees ask natural-language questions across company documents and receive grounded answers with verified citations.",
    example: "Try signing in as Finance Manager to explore refund and compliance policies.",
  },
  {
    title: "2. AI Workspace",
    route: "/",
    description:
      "Ask questions in plain English. DocuMind runs the LangGraph RAG workflow, searches only documents you are allowed to see, renders formatted Markdown answers, and attaches clickable source citations.",
    example: 'Ask: "Compare the refund exceptions in 2023, 2024 and 2025."',
  },
  {
    title: "3. Document Library",
    route: "/documents",
    description:
      "Browse documents stored in DocuMind with department, format, version, status, and classification metadata. Filtering and access control happen on the backend.",
    example: "Filter by Finance or toggle superseded/non-approved documents.",
  },
  {
    title: "4. Ingestion Monitor",
    route: "/ingestion",
    description:
      "See how PDF, DOCX, TXT, and CSV files enter the system. Track processed files, SHA-256 skipped duplicates, failures, and created parent-child chunks.",
    example: "Click any job row to inspect its status and per-file errors.",
  },
  {
    title: "5. Pipeline Inspector",
    route: "/inspector",
    description:
      "Test live hybrid retrieval (Semantic Qdrant + SQLite FTS5 Keyword + RRF fusion) and compare ranks, scores, and retrieval latencies side by side.",
    example: 'Search "XC123" in Keyword vs Semantic mode to see the difference.',
  },
  {
    title: "6. Dev Operations Centre",
    route: "/dev-ops",
    description:
      "Inspect every node of the real LangGraph workflow (validate_auth → understand_query → build_filters → hybrid_retrieve → build_context → generate_answer → finalize) with real inputs, outputs, durations, and JSON inspection.",
    example: 'Click "Inspect Execution" below any AI Workspace answer.',
  },
  {
    title: "7. Access Management",
    route: "/access",
    description:
      "Inspect your current RBAC/ABAC session context and view the user directory (restricted to manager and administrator roles).",
    example: "Sign in as fin_emp to confirm the backend blocks user listing with HTTP 403.",
  },
  {
    title: "8. Evaluation Centre",
    route: "/evaluation",
    description:
      "Run the fixed 25-case benchmark to measure real Precision@6, Recall@6, MRR, NDCG@6, latencies, and security leak counts across retrieval modes.",
    example: "Requires administrator role. Click Run Evaluation to view live results.",
  },
  {
    title: "9. Monitoring Dashboard",
    route: "/monitoring",
    description:
      "View real backend, SQLite, and Qdrant health, indexed document/chunk counts, and redacted audit events.",
    example: "Watch the header status pill polling /api/health every 15 seconds.",
  },
  {
    title: "10. Dev Mode & About Project",
    route: "/about",
    description:
      "Toggle Dev Mode in the top header to reveal raw request/response JSON and technical diagnostics across screens. Dev Mode never bypasses security or reveals secrets.",
    example: "Visit About Project for the complete architecture and technology explanation.",
  },
];

export function GuidedTour() {
  const { tourOpen, setTourOpen } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  if (!tourOpen) return null;

  const current = TOUR_STEPS[step];

  const goTo = (next: number) => {
    setStep(next);
    navigate(TOUR_STEPS[next].route);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-2.5 text-sky-400">
            <Compass className="w-5 h-5" />
            <span className="text-sm font-semibold text-white">Guided Tour</span>
            <span className="text-xs text-slate-400">
              {step + 1} / {TOUR_STEPS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTourOpen(false)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-3">
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-500 transition-all duration-300"
              style={{ width: `${((step + 1) / TOUR_STEPS.length) * 100}%` }}
            />
          </div>
          <h3 className="text-xl font-semibold text-white pt-1">{current.title}</h3>
          <p className="text-sm text-slate-300 leading-relaxed">{current.description}</p>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs text-sky-200">
            <strong className="text-sky-400">Example: </strong>
            {current.example}
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-950/40">
          <button
            type="button"
            onClick={() => setTourOpen(false)}
            className="text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            Skip Tour
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => goTo(step - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 px-3 py-1.5 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            {step < TOUR_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => goTo(step + 1)}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-500 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                Next
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                Finish Tour
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
