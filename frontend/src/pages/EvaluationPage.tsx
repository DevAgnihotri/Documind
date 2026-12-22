import { useMutation } from "@tanstack/react-query";
import { Play, ShieldAlert } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { DevPanel } from "../components/DevPanel";
import { PageIntro } from "../components/PageIntro";

export function EvaluationPage() {
  const evalMutation = useMutation({
    mutationFn: () => api.runEvaluation(6, 25),
  });

  const isForbidden =
    evalMutation.error instanceof ApiError && evalMutation.error.status === 403;

  return (
    <div className="flex flex-col h-full min-h-0 max-w-6xl w-full mx-auto gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 shrink-0">
        <div className="flex-1 min-w-[260px]">
          <PageIntro
            title="Evaluation Centre"
            subtitle="Admin-only live retrieval & access-control evaluation across the 25-case benchmark."
            whatDoesThisDo="Test retrieval quality using a fixed question dataset. View actual Precision@6, Recall@6, MRR, NDCG@6, latency, and security-leak counts."
            whyUseful="Gives objective evidence comparing Semantic, Keyword, and Hybrid retrieval."
          />
        </div>
        <button
          type="button"
          onClick={() => evalMutation.mutate()}
          disabled={evalMutation.isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0176D3] to-[#2563EB] hover:from-[#0B5CAB] hover:to-[#1D4ED8] disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white shadow-sm cursor-pointer shrink-0"
        >
          <Play className="w-4 h-4" />
          {evalMutation.isPending ? "Evaluating..." : "Run Evaluation"}
        </button>
      </div>

      {isForbidden && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center gap-3 text-sm text-amber-800">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>Access denied (403). Evaluation requires administrator role.</span>
        </div>
      )}

      {evalMutation.isError && !isForbidden && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {evalMutation.error instanceof Error ? evalMutation.error.message : "Evaluation failed"}
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto space-y-4">
        {!evalMutation.data && !evalMutation.isPending && !evalMutation.isError && (
          <div className="dm-card rounded-2xl p-10 text-center text-sm text-[#526581]">
            Click <strong className="text-[#172B4D]">Run Evaluation</strong> to execute real Precision@6,
            Recall@6, MRR, NDCG@6, latency, and security-leak checks.
          </div>
        )}

        {evalMutation.data && (
          <>
            <p className="text-xs font-medium text-[#526581]">
              Timestamp: {evalMutation.data.timestamp} · Cases: {evalMutation.data.total_cases} · K=
              {evalMutation.data.k}
            </p>
            <div className="overflow-auto dm-card rounded-2xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAFF] border-b border-slate-200 text-xs text-[#526581] uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5">Mode</th>
                    <th className="px-4 py-3.5">Precision@6</th>
                    <th className="px-4 py-3.5">Recall@6</th>
                    <th className="px-4 py-3.5">MRR</th>
                    <th className="px-4 py-3.5">NDCG@6</th>
                    <th className="px-4 py-3.5">Avg / P95 (ms)</th>
                    <th className="px-4 py-3.5">Security Leaks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(evalMutation.data.modes).map(([mode, m]) => (
                    <tr key={mode} className="hover:bg-[#F0F7FF] transition-colors">
                      <td className="px-4 py-3 font-bold text-[#172B4D] capitalize">{mode}</td>
                      <td className="px-4 py-3 text-[#526581]">{m.precision_at_6 ?? "N/E"}</td>
                      <td className="px-4 py-3 text-[#0176D3] font-semibold">
                        {m.recall_at_6 ?? "N/E"}
                      </td>
                      <td className="px-4 py-3 text-[#526581]">{m.mrr ?? "N/E"}</td>
                      <td className="px-4 py-3 text-[#526581]">{m.ndcg_at_6 ?? "N/E"}</td>
                      <td className="px-4 py-3 text-[#526581]">
                        {m.avg_latency_ms} / {m.p95_latency_ms}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-bold ${
                            m.security_failures.length === 0 ? "text-emerald-600" : "text-red-600"
                          }`}
                        >
                          {m.security_failures.length}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DevPanel title="Raw Evaluation Report JSON" endpoint="POST /api/evaluation/run" data={evalMutation.data} />
          </>
        )}
      </div>
    </div>
  );
}
