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
        subtitle={`Authenticated as ${user?.username ?? ""} (${user?.role ?? ""}, ${user?.department ?? ""}). Only authorized evidence reaches the LLM.`}
        whatDoesThisDo="Ask questions about company documents in plain English. DocuMind searches only documents you are allowed to access and generates a grounded Markdown answer with clickable source citations."
        whyUseful="Get fast, verifiable answers with exact document IDs, versions, and page numbers instead of manually reading hundreds of files."
      />

      {/* Internally scrollable message list */}
      <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-slate-800 bg-slate-900/45 p-5 space-y-4">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center p-6">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6 text-sky-400" />
            </div>
            <h3 className="text-lg font-medium text-white mb-1">Ask Nexora Knowledge Intelligence</h3>
            <p className="text-sm text-slate-400 max-w-lg">
              Choose a suggested question below or type your own to run the full LangGraph RAG workflow.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-xl p-4 sm:p-5 text-sm shadow-sm ${
              msg.role === "user"
                ? "bg-blue-600/20 border border-blue-500/30 ml-8 sm:ml-16 text-white"
                : "bg-slate-900 border border-slate-800 mr-4 sm:mr-10 text-slate-100"
            }`}
          >
            {msg.role === "assistant" ? (
              <div className="dm-markdown">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              </div>
            ) : (
              <p className="whitespace-pre-wrap leading-relaxed font-medium">{msg.content}</p>
            )}

            {msg.meta && (
              <div className="mt-4 pt-3 border-t border-slate-800 space-y-3">
                {msg.meta.insufficient_evidence && (
                  <div className="flex items-center gap-2 text-xs text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Insufficient authorized evidence found.
                  </div>
                )}

                {msg.meta.conflicting_versions.length > 0 && (
                  <div className="rounded-lg bg-amber-950/40 border border-amber-800/50 px-3 py-2 text-xs text-amber-200">
                    Version conflicts detected: {msg.meta.conflicting_versions.join(" · ")}
                  </div>
                )}

                {msg.meta.warnings.length > 0 && (
                  <div className="rounded-lg bg-red-950/40 border border-red-900/50 px-3 py-2 text-xs text-red-200">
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
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-sky-300 transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {cit.doc_id}
                        {cit.version ? ` v${cit.version}` : ""}
                        {cit.page_number ? ` · p.${cit.page_number}` : ""}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    {msg.meta.provider} / {msg.meta.model} · {msg.meta.latency_ms} ms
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
                    className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 font-medium cursor-pointer"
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
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-400">
            Running LangGraph workflow (auth → query understanding → hybrid retrieval → context → generation)...
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-900/60 bg-red-950/40 p-3.5 text-sm text-red-200">
            {error}
          </div>
        )}
      </div>

      {/* Persistent Question Suggestions (always accessible even after first message) */}
      <div className="shrink-0 space-y-2">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowSuggestions((s) => !s)}
            className="text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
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
                className="px-3 py-1.5 rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 hover:border-sky-600/60 disabled:opacity-50 text-xs text-slate-200 transition-colors cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex gap-2.5 pt-1">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about company policies, refund rules, API rollback..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 py-3 text-sm font-medium text-white transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </div>

      {selectedCitation && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-white">{selectedCitation.title}</h3>
                <p className="text-xs text-sky-400 mt-0.5 font-mono">{selectedCitation.doc_id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCitation(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between border-b border-slate-800 pb-1.5">
                <dt className="text-slate-400">Version</dt>
                <dd className="text-slate-100">{selectedCitation.version ?? "N/A"}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-1.5">
                <dt className="text-slate-400">Page</dt>
                <dd className="text-slate-100">{selectedCitation.page_number ?? "N/A"}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-1.5">
                <dt className="text-slate-400">Section</dt>
                <dd className="text-slate-100">{selectedCitation.section_heading ?? "N/A"}</dd>
              </div>
              <div className="flex flex-col gap-1 pt-1">
                <dt className="text-slate-400 text-xs">Chunk UID</dt>
                <dd className="text-slate-300 font-mono text-xs break-all bg-slate-950 p-2 rounded border border-slate-800">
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
