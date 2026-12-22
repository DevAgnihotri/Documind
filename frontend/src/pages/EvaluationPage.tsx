import { useMutation } from "@tanstack/react-query";
import { Play, ShieldAlert } from "lucide-react";
import { api, ApiError } from "../lib/api";

export function EvaluationPage() {
  const evalMutation = useMutation({
    mutationFn: () => api.runEvaluation(6, 25),
  });

  const isForbidden =
    evalMutation.error instanceof ApiError && evalMutation.error.status === 403;

  return (
    <div className="max-w-5xl space-y-5">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">Evaluation Centre</h2>
          <p className="text-xs text-slate-400 mt-1">
            Admin-only live retrieval & access-control evaluation across the 25-case benchmark.
          </p>
        </div>
        <button
          type="button"
          onClick={() => evalMutation.mutate()}
          disabled={evalMutation.isPending}
          className="inline-flex items-center gap-2 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          {evalMutation.isPending ? "Evaluating..." : "Run Evaluation"}
        </button>
      </header>

      {isForbidden && (
        <div className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-4 flex items-center gap-3 text-xs text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Access denied (403). Evaluation requires administrator role.</span>
        </div>
      )}

      {evalMutation.isError && !isForbidden && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/40 p-4 text-xs text-red-200">
          {evalMutation.error instanceof Error ? evalMutation.error.message : "Evaluation failed"}
        </div>
      )}

      {!evalMutation.data && !evalMutation.isPending && !evalMutation.isError && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-6 text-xs text-slate-400">
          Click <strong className="text-slate-200">Run Evaluation</strong> to execute real Precision@6,
          Recall@6, MRR, NDCG@6, latency, and security-leak checks against the indexed corpus.
        </div>
      )}

      {evalMutation.data && (
        <div className="space-y-4">
          <p className="text-xs text-slate-400">
            Timestamp: {evalMutation.data.timestamp} · Cases: {evalMutation.data.total_cases} · K=
            {evalMutation.data.k}
          </p>
          <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/50">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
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
                  <tr key={mode}>
                    <td className="px-4 py-2.5 font-medium text-white capitalize">{mode}</td>
                    <td className="px-4 py-2.5 text-slate-300">{m.precision_at_6 ?? "N/E"}</td>
                    <td className="px-4 py-2.5 text-slate-300">{m.recall_at_6 ?? "N/E"}</td>
                    <td className="px-4 py-2.5 text-slate-300">{m.mrr ?? "N/E"}</td>
                    <td className="px-4 py-2.5 text-slate-300">{m.ndcg_at_6 ?? "N/E"}</td>
                    <td className="px-4 py-2.5 text-slate-300">
                      {m.avg_latency_ms} / {m.p95_latency_ms}
                    </td>
                    <td className="px-4 py-2.5">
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
          <p className="text-[11px] text-slate-500">
            Note: Answer-level LLM faithfulness judging is not enabled by default to avoid unapproved external API charges.
          </p>
        </div>
      )}
    </div>
  );
}
