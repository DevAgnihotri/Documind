import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { DevPanel } from "../components/DevPanel";
import { PageIntro } from "../components/PageIntro";

export function SettingsPage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["safe-settings"],
    queryFn: api.settings,
  });

  return (
    <div className="flex flex-col h-full min-h-0 max-w-5xl w-full mx-auto gap-4">
      <PageIntro
        title="System Settings"
        subtitle="Read-only backend configuration. API keys and secrets are never sent to the browser."
        whatDoesThisDo="See active LLM provider availability, model IDs, chunking parameters, and retrieval settings without exposing secrets."
        whyUseful="Confirms the running configuration safely during demos and troubleshooting."
      />

      {isLoading && <p className="text-sm text-slate-400">Loading settings...</p>}
      {isError && (
        <div className="rounded-xl border border-red-900/60 bg-red-950/40 p-4 text-sm text-red-200">
          {error instanceof Error ? error.message : "Failed to load settings"}
        </div>
      )}

      {data && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-2.5">
              <h3 className="text-sm font-medium text-white">LLM Providers</h3>
              <p className="text-slate-400">
                Active Primary:{" "}
                <span className="text-sky-300 font-medium">{data.llm.active_provider}</span>
              </p>
              {(["gemini", "groq", "openrouter"] as const).map((p) => (
                <div
                  key={p}
                  className="flex items-center justify-between border-t border-slate-800 pt-2"
                >
                  <span className="capitalize text-slate-200">
                    {p} ({data.llm[p].model ?? "unconfigured"})
                  </span>
                  <span
                    className={
                      data.llm[p].api_key_configured ? "text-emerald-400" : "text-slate-500"
                    }
                  >
                    {data.llm[p].api_key_configured ? "Key configured" : "No key"}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-2">
              <h3 className="text-sm font-medium text-white">Retrieval Configuration</h3>
              <div className="flex justify-between">
                <span className="text-slate-400">Initial Top-K</span>
                <span className="text-slate-200">{data.retrieval.initial_top_k}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Final Top-K</span>
                <span className="text-slate-200">{data.retrieval.final_top_k}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">RRF Constant (k)</span>
                <span className="text-slate-200">{data.retrieval.rrf_k}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">CrossEncoder Reranker</span>
                <span className="text-slate-200">
                  {data.retrieval.enable_reranker ? "Enabled" : "Disabled (8 GB RAM default)"}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-2">
              <h3 className="text-sm font-medium text-white">Local Embeddings & Chunking</h3>
              <div className="flex justify-between">
                <span className="text-slate-400">Model</span>
                <span className="text-slate-200 font-mono text-[11px]">
                  {data.ingestion.embedding_model}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Child / Overlap / Parent</span>
                <span className="text-slate-200">
                  {data.ingestion.chunk_size_tokens} / {data.ingestion.chunk_overlap_tokens} /{" "}
                  {data.ingestion.parent_chunk_size_tokens} tokens
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Batch Size</span>
                <span className="text-slate-200">{data.ingestion.embedding_batch_size}</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-2">
              <h3 className="text-sm font-medium text-white">Observability</h3>
              <div className="flex justify-between">
                <span className="text-slate-400">LangSmith Tracing</span>
                <span className="text-slate-200">
                  {data.observability.langsmith_tracing ? "Enabled" : "Disabled"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Project</span>
                <span className="text-slate-200">{data.observability.langsmith_project}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">LangSmith API Key</span>
                <span className="text-slate-200">
                  {data.observability.langsmith_api_key_configured ? "Configured" : "Not configured"}
                </span>
              </div>
            </div>
          </div>
          <DevPanel title="Resolved Non-Secret Settings JSON" endpoint="GET /api/settings" data={data} />
        </div>
      )}
    </div>
  );
}
