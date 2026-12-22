import { CheckCircle2, Cpu, Database, Lock, Search, Workflow } from "lucide-react";
import { PageIntro } from "../components/PageIntro";

const STACK_SECTIONS = [
  {
    title: "Frontend",
    icon: Cpu,
    items: [
      ["React + TypeScript", "Reusable, type-safe UI components catching bugs before runtime."],
      ["Vite + Tailwind CSS", "Fast builds and consistent dark-navy enterprise styling."],
      ["react-markdown + remark-gfm", "Safe Markdown answer rendering (tables, lists, code) without raw HTML."],
    ],
  },
  {
    title: "Backend & Storage",
    icon: Database,
    items: [
      ["FastAPI + Pydantic", "Validated REST APIs, typed request/response schemas, automatic OpenAPI docs."],
      ["SQLite + SQLAlchemy", "Stores users, documents, versions, chunks, ingestion jobs, and audit events."],
      ["SQLite FTS5 (BM25)", "Exact keyword and policy-ID search (e.g., XC123)."],
      ["Qdrant Local Persistent", "Stores local vector embeddings with zero external server required."],
    ],
  },
  {
    title: "Embeddings, Retrieval & AI",
    icon: Search,
    items: [
      ["FastEmbed (all-MiniLM-L6-v2)", "Local CPU embeddings suited for 8 GB RAM Windows machines."],
      ["Reciprocal Rank Fusion (RRF)", "Combines semantic vector ranks with BM25 keyword ranks."],
      ["LangGraph", "Orchestrates the 7-node RAG workflow with conditional routing and tracing."],
      ["Google Gemini (gemini-3.5-flash-lite)", "Primary remote LLM provider; Groq and OpenRouter supported as alternatives."],
    ],
  },
  {
    title: "Security & Access Control",
    icon: Lock,
    items: [
      ["PBKDF2-HMAC-SHA256", "Salted password hashing — plaintext passwords are never stored."],
      ["HMAC-SHA256 Bearer Tokens", "Signed, expiring session tokens validated in trusted backend code."],
      ["RBAC + ABAC Policy Engine", "Enforces role, department, region, classification, and document status before retrieval."],
    ],
  },
];

const PIPELINE_STEPS = [
  "1. User submits a question",
  "2. validate_auth verifies token & RBAC/ABAC context",
  "3. understand_query classifies intent & extracts IDs/years/departments",
  "4. build_filters builds permission-preserving metadata filters",
  "5. hybrid_retrieve runs Qdrant semantic + SQLite FTS5 keyword + RRF",
  "6. build_context expands authorized parents, deduplicates & enforces token budget",
  "7. generate_answer calls Gemini with untrusted <EVIDENCE> & validates citations",
  "8. finalize returns structured answer, citations, conflicts & full node trace",
];

const STATUS_ITEMS = [
  { label: "Ingestion (PDF, DOCX, TXT, CSV, SHA-256 dedup, parent-child chunking)", status: "Implemented & Tested" },
  { label: "RBAC/ABAC Authentication & Authorization", status: "Implemented & Tested" },
  { label: "Hybrid Retrieval (Qdrant + FTS5 + RRF) & Context Engineering", status: "Implemented & Tested" },
  { label: "Gemini (gemini-3.5-flash-lite) Live Generation & Citation Validation", status: "Implemented & Live-Verified" },
  { label: "LangGraph 7-Node Workflow & Dev Operations Centre", status: "Implemented & Tested" },
  { label: "CrossEncoder Reranker & LangSmith Tracing", status: "Optional & Disabled by Default" },
  { label: "Groq & OpenRouter Adapters", status: "Implemented (Pending Valid Credentials)" },
];

export function AboutPage() {
  return (
    <div className="flex flex-col h-full min-h-0 max-w-6xl w-full mx-auto gap-4">
      <PageIntro
        title="About DocuMind"
        subtitle="Enterprise Knowledge Intelligence Platform built for Nexora Technologies Pvt. Ltd."
        whatDoesThisDo="Explains how DocuMind works, why each technology was selected, the complete RAG pipeline, and what is implemented vs optional."
      />

      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-6 pb-6">
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 space-y-3">
          <h3 className="text-lg font-semibold text-white">What Problem Does DocuMind Solve?</h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            Employees often waste hours searching through policies, manuals, contracts, and spreadsheets across departments.
            DocuMind combines <strong>local CPU document indexing</strong>, <strong>hybrid semantic + keyword search</strong>,
            and <strong>strict backend RBAC/ABAC authorization</strong> with grounded LLM generation so employees get accurate,
            cited answers — without ever exposing unauthorized documents to the user or the LLM.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {STACK_SECTIONS.map(({ title, icon: Icon, items }) => (
            <div key={title} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sky-400">
                <Icon className="w-4 h-4" />
                <h4 className="text-sm font-semibold text-white">{title}</h4>
              </div>
              <dl className="space-y-2.5 text-xs">
                {items.map(([name, desc]) => (
                  <div key={name}>
                    <dt className="font-semibold text-slate-100">{name}</dt>
                    <dd className="text-slate-400 mt-0.5 leading-relaxed">{desc}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 space-y-3">
          <div className="flex items-center gap-2 text-sky-400">
            <Workflow className="w-4 h-4" />
            <h3 className="text-base font-semibold text-white">Complete RAG Pipeline</h3>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-200">
            {PIPELINE_STEPS.map((s) => (
              <li key={s} className="rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
                {s}
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 space-y-3">
          <h3 className="text-base font-semibold text-white">Implementation Status</h3>
          <div className="space-y-2">
            {STATUS_ITEMS.map((item) => (
              <div
                key={item.label}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs"
              >
                <span className="inline-flex items-center gap-2 text-slate-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  {item.label}
                </span>
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] text-sky-300 font-medium">
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
