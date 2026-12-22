import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Compass, X } from "lucide-react";
import { useAuth } from "../lib/auth";

interface TourStep {
  target: string; // matches data-tour="..."
  title: string;
  route: string;
  description: string;
  example: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    target: "nav-workspace",
    title: "AI Workspace",
    route: "/",
    description:
      "Ask questions about company documents in plain English. DocuMind runs the LangGraph RAG workflow and returns formatted Markdown answers with clickable source citations.",
    example: 'Try: "Compare the refund exceptions in 2023, 2024 and 2025."',
  },
  {
    target: "nav-documents",
    title: "Document Library",
    route: "/documents",
    description:
      "Browse all documents stored in DocuMind with their departments, formats, versions, and classifications. The list scrolls independently while filters stay fixed.",
    example: "Filter by Finance or toggle superseded/non-approved versions.",
  },
  {
    target: "nav-ingestion",
    title: "Ingestion Monitor",
    route: "/ingestion",
    description:
      "Track how PDF, DOCX, TXT, and CSV files enter the system — processed files, SHA-256 skipped duplicates, failures, and created parent-child chunks.",
    example: "Click any job row to view its real status and per-file error list.",
  },
  {
    target: "nav-inspector",
    title: "Pipeline Inspector",
    route: "/inspector",
    description:
      "Test live hybrid retrieval (Qdrant Semantic + SQLite FTS5 Keyword + RRF) and compare ranks, scores, and latencies side by side.",
    example: 'Search "XC123" in Keyword vs Semantic mode.',
  },
  {
    target: "nav-devops",
    title: "Dev Operations Centre",
    route: "/dev-ops",
    description:
      "Click any of the 7 LangGraph workflow nodes to inspect real sanitized inputs, outputs, execution duration, status, and raw JSON.",
    example: 'Click "Inspect Execution" below any AI Workspace answer.',
  },
  {
    target: "nav-access",
    title: "Access Management",
    route: "/access",
    description:
      "View your active RBAC/ABAC session context and the user directory (restricted to manager and administrator roles on the backend).",
    example: "Employees see a clear HTTP 403 denied notice.",
  },
  {
    target: "nav-evaluation",
    title: "Evaluation Centre",
    route: "/evaluation",
    description:
      "Run the 25-case benchmark to measure real Precision@6, Recall@6, MRR, NDCG@6, latencies, and zero-leak security checks.",
    example: "Administrator role required.",
  },
  {
    target: "nav-monitoring",
    title: "Monitoring Dashboard",
    route: "/monitoring",
    description:
      "Monitor live backend, SQLite, and Qdrant health, actual indexed document/chunk counts, and redacted audit events.",
    example: "Updates automatically from real backend APIs.",
  },
  {
    target: "header-health",
    title: "Live Backend Status",
    route: "/",
    description:
      "Always know whether the FastAPI backend, SQLite database, and Qdrant local vector store are Online, Offline, or Degraded — with real latency.",
    example: "Polls /api/health every 15 seconds.",
  },
  {
    target: "header-devmode",
    title: "Dev Mode Toggle",
    route: "/about",
    description:
      "Switch Dev Mode ON to reveal API endpoints, raw JSON payloads, and technical diagnostics across every screen. It never bypasses security or exposes secrets.",
    example: "Visit About Project for the complete architecture overview.",
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function GuidedTour() {
  const { tourOpen, setTourOpen } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  const current = TOUR_STEPS[step];

  useEffect(() => {
    if (!tourOpen) return;
    const measure = () => {
      const el = document.querySelector(`[data-tour="${current.target}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
      } else {
        setRect(null);
      }
    };
    const timer = setTimeout(measure, 120);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", measure);
    };
  }, [tourOpen, step, current.target]);

  if (!tourOpen) return null;

  const goTo = (next: number) => {
    setStep(next);
    navigate(TOUR_STEPS[next].route);
  };

  // Position compact popover cleanly next to the highlighted element
  const cardWidth = 360;
  let cardStyle: React.CSSProperties = {
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
  };
  if (rect) {
    const placeRight = rect.left + rect.width + 20 + cardWidth < window.innerWidth;
    if (rect.top < 80) {
      // Top header element -> place below
      const clampedLeft = Math.min(
        Math.max(16, rect.left),
        window.innerWidth - cardWidth - 16
      );
      cardStyle = { top: rect.top + rect.height + 16, left: clampedLeft };
    } else if (placeRight) {
      const clampedTop = Math.min(Math.max(16, rect.top - 10), window.innerHeight - 290);
      cardStyle = { top: clampedTop, left: rect.left + rect.width + 20 };
    } else {
      cardStyle = { top: rect.top + rect.height + 16, left: 16 };
    }
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-none">
      {/* Crisp spotlight ring with subtle cutout veil — NO blurry background! */}
      {rect && (
        <div
          className="fixed rounded-xl border-2 border-[#0176D3] dm-spotlight-ring transition-all duration-300 ease-out pointer-events-none"
          style={{
            top: rect.top - 5,
            left: rect.left - 5,
            width: rect.width + 10,
            height: rect.height + 10,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.28)",
          }}
        />
      )}

      {/* Compact Floating Popover Card */}
      <div
        className="fixed w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-blue-200 shadow-2xl pointer-events-auto transition-all duration-300 ease-out overflow-hidden"
        style={cardStyle}
      >
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#0176D3] to-[#8B5CF6] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4" />
            <span className="text-sm font-semibold">
              Step {step + 1} of {TOUR_STEPS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTourOpen(false)}
            className="text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          <h3 className="text-lg font-bold text-[#172B4D]">{current.title}</h3>
          <p className="text-sm text-[#526581] leading-relaxed">{current.description}</p>
          <div className="rounded-lg bg-[#EAF4FF] border border-blue-100 px-3 py-2 text-xs text-[#0B5CAB]">
            <strong>Example: </strong>
            {current.example}
          </div>
          <div className="flex gap-1 pt-1">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.target}
                type="button"
                aria-label={`Go to step ${idx + 1}`}
                onClick={() => goTo(idx)}
                className={`h-1.5 flex-1 rounded-full transition-all cursor-pointer ${
                  idx === step ? "bg-[#0176D3]" : idx < step ? "bg-blue-300" : "bg-slate-200"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setTourOpen(false)}
            className="text-xs font-medium text-[#526581] hover:text-[#172B4D] cursor-pointer"
          >
            Skip
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => goTo(step - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-[#172B4D] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            {step < TOUR_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => goTo(step + 1)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0176D3] hover:bg-[#0B5CAB] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Next
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
