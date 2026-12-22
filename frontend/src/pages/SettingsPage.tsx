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
        whatDoesThisDo="See active LLM provider availability, model IDs, chunking parameters, and retrieval settings safely."
        whyUseful="Confirms running configuration during demos without exposing any credentials."
      />

      {isLoading && <p className="text-sm text-[#526581]">Loading settings...</p>}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error instanceof Error ? error.message : "Failed to load settings"}
        </div>
      )}

      {data && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="dm-card rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-bold text-[#172B4D]">LLM Providers</h3>
              <p className="text-xs text-[#526581]">
                Active Primary:{" "}
                <span className="text-[#0176D3] font-bold">{data.llm.active_provider}</span>
              </p>
              {(["gemini", "groq", "openrouter"] as const).map((p) => (
                <div
                  key={p}
                  className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs"
                >
                  <span className="capitalize font-medium text-[#172B4D]">
                    {p} ({data.llm[p].model ?? "unconfigured"})
                  </span>
                  <span
                    className={`font-semibold ${
                      data.llm[p].api_key_configured ? "text-emerald-600" : "text-[#8293AA]"
                    }`}
                  >
                    {data.llm[p].api_key_configured ? "Key configured" : "No key"}
                  </span>
                </div>
              ))}
            </div>

            <div className="dm-card rounded-2xl p-5 space-y-2.5 text-xs">
              <h3 className="text-base font-bold text-[#172B4D]">Retrieval Configuration</h3>
              <div className="flex justify-between">
                <span className="text-[#526581]">Initial Top-K</span>
                <span className="font-semibold text-[#172B4D]">{data.retrieval.initial_top_k}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526581]">Final Top-K</span>
                <span className="font-semibold text-[#172B4D]">{data.retrieval.final_top_k}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526581]">RRF Constant (k)</span>
                <span className="font-semibold text-[#172B4D]">{data.retrieval.rrf_k}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526581]">CrossEncoder Reranker</span>
                <span className="font-semibold text-[#172B4D]">
                  {data.retrieval.enable_reranker ? "Enabled" : "Disabled (8 GB RAM default)"}
                </span>
              </div>
            </div>

            <div className="dm-card rounded-2xl p-5 space-y-2.5 text-xs">
              <h3 className="text-base font-bold text-[#172B4D]">Local Embeddings & Chunking</h3>
              <div className="flex justify-between">
                <span className="text-[#526581]">Model</span>
                <span className="font-mono text-[#0B5CAB] font-medium">
                  {data.ingestion.embedding_model}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526581]">Child / Overlap / Parent</span>
                <span className="font-semibold text-[#172B4D]">
                  {data.ingestion.chunk_size_tokens} / {data.ingestion.chunk_overlap_tokens} /{" "}
                  {data.ingestion.parent_chunk_size_tokens} tokens
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526581]">Batch Size</span>
                <span className="font-semibold text-[#172B4D]">
                  {data.ingestion.embedding_batch_size}
                </span>
              </div>
            </div>

            <div className="dm-card rounded-2xl p-5 space-y-2.5 text-xs">
              <h3 className="text-base font-bold text-[#172B4D]">Observability</h3>
              <div className="flex justify-between">
                <span className="text-[#526581]">LangSmith Tracing</span>
                <span className="font-semibold text-[#172B4D]">
                  {data.observability.langsmith_tracing ? "Enabled" : "Disabled"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526581]">Project</span>
                <span className="font-semibold text-[#172B4D]">
                  {data.observability.langsmith_project}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526581]">LangSmith API Key</span>
                <span className="font-semibold text-[#172B4D]">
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
