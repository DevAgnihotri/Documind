import { useQuery } from "@tanstack/react-query";
import { Activity, Database, ShieldAlert } from "lucide-react";
import { api, ApiError } from "../lib/api";

export function MonitoringPage() {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: api.health,
    refetchInterval: 15000,
  });

  const summary = useQuery({
    queryKey: ["monitoring-summary"],
    queryFn: api.monitoringSummary,
    retry: false,
    refetchInterval: 15000,
  });

  const isForbidden =
    summary.error instanceof ApiError && summary.error.status === 403;

  return (
    <div className="max-w-6xl space-y-5">
      <header>
        <h2 className="text-xl font-semibold text-white">Monitoring Dashboard</h2>
        <p className="text-xs text-slate-400 mt-1">
          Live component health, actual SQLite/Qdrant counts, ingestion jobs, and redacted audit logs.
        </p>
      </header>

      {health.data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Backend</span>
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-lg font-semibold text-white mt-2 capitalize">
              {health.data.components.backend.status}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Env: {health.data.environment}</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>SQLite</span>
              <Database className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-lg font-semibold text-white mt-2 capitalize">
              {health.data.components.sqlite.status}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Qdrant Local</span>
              <Database className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-lg font-semibold text-white mt-2 capitalize">
              {health.data.components.qdrant.status}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Collections: {health.data.components.qdrant.collections_count ?? 0}
            </p>
          </div>
        </div>
      )}

      {isForbidden && (
        <div className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-4 flex items-center gap-3 text-xs text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Detailed monitoring summary requires administrator role (403).</span>
        </div>
      )}

      {summary.data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
              <p className="text-xs text-slate-400">Indexed Documents</p>
              <p className="text-2xl font-semibold text-white mt-1">
                {summary.data.documents_count}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
              <p className="text-xs text-slate-400">Total Chunks (Parent + Child)</p>
              <p className="text-2xl font-semibold text-white mt-1">{summary.data.chunks_count}</p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <h3 className="text-sm font-medium text-white mb-3">Recent Audit Events</h3>
            {summary.data.recent_audit_events.length === 0 ? (
              <p className="text-xs text-slate-400">No audit events recorded yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {summary.data.recent_audit_events.map((a, i) => (
                  <li key={i} className="text-slate-300">
                    <span className="font-mono text-sky-300">{a.username}</span> · {a.action} ·{" "}
                    {a.decision} ({a.reason})
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
