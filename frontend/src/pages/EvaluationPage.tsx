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
            whyUseful="Gives objective evidence comparing Semantic, Keyword, and Hybrid retrieval instead of guessing."
          />
        </div>
        <button
          type="button"
          onClick={() => evalMutation.mutate()}
          disabled={evalMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-xs font-medium text-white cursor-pointer shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          {evalMutation.isPending ? "Evaluating..." : "Run Evaluation"}
        </button>
      </div>

      {isForbidden && (
        <div className="rounded-xl border border-amber-800/60 bg-amber-950/30 p-4 flex items-center gap-3 text-sm text-amber-200">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>Access denied (403). Evaluation requires administrator role.</span>
        </div>
      )}

      {evalMutation.isError && !isForbidden && (
        <div className="rounded-xl border border-red-900/60 bg-red-950/40 p-4 text-sm text-red-200">
          {evalMutation.error instanceof Error ? evalMutation.error.message : "Evaluation failed"}
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto space-y-4">
        {!evalMutation.data && !evalMutation.isPending && !evalMutation.isError && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
            Click <strong className="text-slate-200">Run Evaluation</strong> to execute real Precision@6,
            Recall@6, MRR, NDCG@6, latency, and security-leak checks.
          </div>
        )}

        {evalMutation.data && (
          <>
            <p className="text-xs text-slate-400">
              Timestamp: {evalMutation.data.timestamp} · Cases: {evalMutation.data.total_cases} · K=
              {evalMutation.data.k}
            </p>
            <div className="overflow-auto rounded-xl border border-slate-800 bg-slate-900/50">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Precision@6</th>
                    <th className="px-4 py-3">Recall@6</th>
                    <th className="px-4 py-3">MRR</th>
                    <th className="px-4 py-3">NDCG@6</th>
                    <th className="px-4 py-3">Avg / P95 (ms)</th>
                    <th className="px-4 py-3">Security Leaks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {Object.entries(evalMutation.data.modes).map(([mode, m]) => (
                    <tr key={mode} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium text-white capitalize">{mode}</td>
                      <td className="px-4 py-3 text-slate-300">{m.precision_at_6 ?? "N/E"}</td>
                      <td className="px-4 py-3 text-slate-300">{m.recall_at_6 ?? "N/E"}</td>
                      <td className="px-4 py-3 text-slate-300">{m.mrr ?? "N/E"}</td>
                      <td className="px-4 py-3 text-slate-300">{m.ndcg_at_6 ?? "N/E"}</td>
                      <td className="px-4 py-3 text-slate-300">
                        {m.avg_latency_ms} / {m.p95_latency_ms}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            m.security_failures.length === 0 ? "text-emerald-400" : "text-red-400"
                          }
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
