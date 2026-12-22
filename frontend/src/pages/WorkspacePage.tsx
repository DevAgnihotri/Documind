import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertTriangle, FileText, Send, Sparkles, Workflow, X } from "lucide-react";
import { api, type AskResponse, type Citation } from "../lib/api";
import { useAuth } from "../lib/auth";
import { DevPanel } from "../components/DevPanel";
import { PageIntro } from "../components/PageIntro";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  meta?: AskResponse;
}

const SAMPLE_PROMPTS = [
  "What is the current enterprise refund policy?",
  "Compare the refund exceptions in 2023, 2024 and 2025.",
  "Find policy XC123.",
  "What is the leave policy for engineering employees?",
  "What does the API deployment manual say about rollback?",
];

export function WorkspacePage() {
  const { user, recordExecution, setSelectedExecutionId } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(true);

  const sendQuery = async (queryText: string) => {
    const q = queryText.trim();
    if (!q || loading) return;
    setError(null);
    setInput("");
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: q }]);
    setLoading(true);
    try {
      const resp = await api.ask(q);
      recordExecution(resp);
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", content: resp.answer, meta: resp },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Query failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuery(input);
  };

  return (
    <div className="flex flex-col h-full min-h-0 max-w-5xl w-full mx-auto gap-4">
      <PageIntro
        title="AI Workspace"
        subtitle={`Signed in as ${user?.username ?? ""} (${user?.role ?? ""}, ${user?.department ?? ""}). Only authorized evidence reaches the LLM.`}
        whatDoesThisDo="Ask questions about company documents in plain English. DocuMind searches only documents you are allowed to access and generates a grounded Markdown answer with clickable source citations."
        whyUseful="Get fast, verifiable answers with exact document IDs, versions, and page numbers."
      />

      {/* Internally scrollable message list */}
      <div className="flex-1 min-h-0 overflow-y-auto dm-card rounded-2xl p-5 lg:p-6 space-y-5">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 dm-fade-up">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0176D3] via-[#2563EB] to-[#8B5CF6] flex items-center justify-center mb-5 shadow-lg shadow-blue-500/25">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-2xl font-bold text-[#172B4D] mb-2">
              Ask Nexora Knowledge Intelligence
            </h3>
            <p className="text-sm lg:text-base text-[#526581] max-w-lg leading-relaxed">
              Pick a suggested question below or type your own to run the full 7-node LangGraph RAG workflow.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-2xl p-5 dm-fade-up ${
              msg.role === "user"
                ? "bg-gradient-to-r from-[#0176D3] to-[#2563EB] text-white ml-8 sm:ml-20 shadow-md shadow-blue-500/20"
                : "bg-[#F8FAFF] border border-blue-100 mr-2 sm:mr-10 text-[#172B4D] shadow-xs"
            }`}
          >
            {msg.role === "assistant" ? (
              <div className="dm-markdown">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              </div>
            ) : (
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed font-medium">
                {msg.content}
              </p>
            )}

            {msg.meta && (
              <div className="mt-4 pt-3.5 border-t border-slate-200/80 space-y-3">
                {msg.meta.insufficient_evidence && (
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Insufficient authorized evidence found.
                  </div>
                )}

                {msg.meta.conflicting_versions.length > 0 && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                    <strong>Version conflicts detected:</strong>{" "}
                    {msg.meta.conflicting_versions.join(" · ")}
                  </div>
                )}

                {msg.meta.warnings.length > 0 && (
                  <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                    {msg.meta.warnings.join(" | ")}
                  </div>
                )}

                {msg.meta.citations.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {msg.meta.citations.map((cit) => (
                      <button
                        key={`${cit.doc_id}-${cit.chunk_uid}`}
                        type="button"
                        onClick={() => setSelectedCitation(cit)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#EAF4FF] border border-blue-200 text-xs font-semibold text-[#0176D3] shadow-2xs transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {cit.doc_id}
                        {cit.version ? ` v${cit.version}` : ""}
                        {cit.page_number ? ` · p.${cit.page_number}` : ""}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526581]">
                  <span>
                    <strong className="text-[#172B4D]">{msg.meta.provider}</strong> /{" "}
                    {msg.meta.model} · {msg.meta.latency_ms} ms
                    {msg.meta.token_usage?.total_tokens
                      ? ` · ${msg.meta.token_usage.total_tokens} tokens`
                      : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (msg.meta?.execution_id) {
                        setSelectedExecutionId(msg.meta.execution_id);
                      }
                      navigate("/dev-ops");
                    }}
                    className="inline-flex items-center gap-1.5 text-[#0176D3] hover:text-[#0B5CAB] font-semibold cursor-pointer"
                  >
                    <Workflow className="w-3.5 h-3.5" />
                    Inspect Execution
                  </button>
                </div>

                <DevPanel
                  title="Ask Response JSON"
                  endpoint="POST /api/query/ask"
                  data={msg.meta}
                />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-[#EAF4FF] to-[#F3EEFF] p-5 text-sm text-[#0B5CAB] flex items-center gap-3 dm-fade-up">
            <Sparkles className="w-5 h-5 text-[#8B5CF6] animate-pulse shrink-0" />
            <span>
              Running LangGraph workflow (auth → query understanding → hybrid retrieval → context → generation)...
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}
      </div>

      {/* Persistent Question Suggestions + Gradient Composer */}
      <div className="shrink-0 space-y-2.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowSuggestions((s) => !s)}
            className="text-xs font-semibold text-[#526581] hover:text-[#0176D3] cursor-pointer"
          >
            {showSuggestions ? "Hide suggested questions" : "Show suggested questions"}
          </button>
        </div>
        {showSuggestions && (
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={loading}
                onClick={() => void sendQuery(p)}
                className="px-3.5 py-1.5 rounded-full border border-blue-200 bg-white hover:bg-[#EAF4FF] hover:border-[#0176D3] disabled:opacity-50 text-xs font-medium text-[#172B4D] shadow-2xs transition-all cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex gap-2.5 p-1.5 rounded-2xl bg-white border border-blue-200 shadow-md shadow-blue-900/5 focus-within:ring-2 focus-within:ring-blue-500/25 focus-within:border-[#0176D3]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about company policies, refund rules, API rollback..."
            className="flex-1 bg-transparent px-4 py-2.5 text-[15px] text-[#172B4D] placeholder-[#8293AA] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0176D3] to-[#2563EB] hover:from-[#0B5CAB] hover:to-[#1D4ED8] disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </div>

      {selectedCitation && (
        <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dm-fade-up">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="text-lg font-bold text-[#172B4D]">{selectedCitation.title}</h3>
                <p className="text-xs text-[#0176D3] mt-0.5 font-mono font-semibold">
                  {selectedCitation.doc_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCitation(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-[#526581]">Version</dt>
                <dd className="text-[#172B4D] font-medium">{selectedCitation.version ?? "N/A"}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-[#526581]">Page</dt>
                <dd className="text-[#172B4D] font-medium">
                  {selectedCitation.page_number ?? "N/A"}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-[#526581]">Section</dt>
                <dd className="text-[#172B4D] font-medium">
                  {selectedCitation.section_heading ?? "N/A"}
                </dd>
              </div>
              <div className="flex flex-col gap-1 pt-1">
                <dt className="text-[#526581] text-xs font-medium">Chunk UID</dt>
                <dd className="text-[#0B5CAB] font-mono text-xs break-all bg-[#EAF4FF] p-2.5 rounded-lg border border-blue-100">
                  {selectedCitation.chunk_uid}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
