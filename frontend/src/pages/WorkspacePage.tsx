import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, FileText, GitBranch, Send, X } from "lucide-react";
import { api, type AskResponse, type Citation } from "../lib/api";
import { useAuth } from "../lib/auth";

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
  "What does the API deployment manual say about rollback?",
];

export function WorkspacePage() {
  const { user, setLastAsk } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null);

  const sendQuery = async (queryText: string) => {
    const q = queryText.trim();
    if (!q || loading) return;
    setError(null);
    setInput("");
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: q }]);
    setLoading(true);
    try {
      const resp = await api.ask(q);
      setLastAsk(resp);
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
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-5xl">
      <header className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">AI Workspace</h2>
          <p className="text-xs text-slate-400 mt-1">
            Authenticated as <span className="text-slate-200">{user?.username}</span> ({user?.role},{" "}
            {user?.department}). Only authorized evidence reaches the LLM.
          </p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-900/40 p-4 space-y-4">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center p-6">
            <p className="text-sm text-slate-300 mb-4">
              Ask a question across Nexora Technologies enterprise documents.
            </p>
            <div className="flex flex-wrap justify-center gap-2 max-w-2xl">
              {SAMPLE_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void sendQuery(p)}
                  className="px-3 py-1.5 rounded-md border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-xs text-slate-200 transition-colors cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-lg p-4 text-sm ${
              msg.role === "user"
                ? "bg-sky-600/20 border border-sky-500/30 ml-12 text-white"
                : "bg-slate-900 border border-slate-800 mr-8 text-slate-100"
            }`}
          >
            <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

            {msg.meta && (
              <div className="mt-3 pt-3 border-t border-slate-800 space-y-2.5">
                {msg.meta.insufficient_evidence && (
                  <div className="flex items-center gap-2 text-xs text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Insufficient authorized evidence found.
                  </div>
                )}

                {msg.meta.conflicting_versions.length > 0 && (
                  <div className="rounded bg-amber-950/40 border border-amber-800/50 px-2.5 py-1.5 text-xs text-amber-200">
                    Version conflicts detected: {msg.meta.conflicting_versions.join(" · ")}
                  </div>
                )}

                {msg.meta.warnings.length > 0 && (
                  <div className="rounded bg-red-950/40 border border-red-900/50 px-2.5 py-1.5 text-xs text-red-200">
                    {msg.meta.warnings.join(" | ")}
                  </div>
                )}

                {msg.meta.citations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.meta.citations.map((cit) => (
                      <button
                        key={`${cit.doc_id}-${cit.chunk_uid}`}
                        type="button"
                        onClick={() => setSelectedCitation(cit)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-sky-300 cursor-pointer"
                      >
                        <FileText className="w-3 h-3" />
                        {cit.doc_id}
                        {cit.page_number ? ` · p.${cit.page_number}` : ""}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    {msg.meta.provider} / {msg.meta.model} · {msg.meta.latency_ms} ms
                    {msg.meta.token_usage?.total_tokens
                      ? ` · ${msg.meta.token_usage.total_tokens} tokens`
                      : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate("/inspector")}
                    className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    <GitBranch className="w-3 h-3" />
                    Inspect Pipeline
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-xs text-slate-400">
            Running LangGraph workflow (auth → query understanding → hybrid retrieval → context → generation)...
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-900/60 bg-red-950/40 p-3 text-xs text-red-200">
            {error}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about company policies, refund rules, API rollback..."
          className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-2 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2.5 text-sm font-medium text-white cursor-pointer"
        >
          <Send className="w-4 h-4" />
          Ask
        </button>
      </form>

      {selectedCitation && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-900 p-5">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">{selectedCitation.title}</h3>
                <p className="text-xs text-sky-400 mt-0.5">{selectedCitation.doc_id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCitation(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-400">Version</dt>
                <dd className="text-slate-200">{selectedCitation.version ?? "N/A"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Page</dt>
                <dd className="text-slate-200">{selectedCitation.page_number ?? "N/A"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Section</dt>
                <dd className="text-slate-200">{selectedCitation.section_heading ?? "N/A"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Chunk UID</dt>
                <dd className="text-slate-300 font-mono text-[11px]">{selectedCitation.chunk_uid}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
