import { useQuery } from "@tanstack/react-query";
import { Activity, Database, ShieldAlert } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { DevPanel } from "../components/DevPanel";
import { PageIntro } from "../components/PageIntro";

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
    <div className="flex flex-col h-full min-h-0 max-w-6xl w-full mx-auto gap-4">
      <PageIntro
        title="Monitoring Dashboard"
        subtitle="Live component health, actual SQLite/Qdrant counts, ingestion activity, and redacted audit events."
        whatDoesThisDo="See the current health of the application, database, vector storage, ingestion jobs, and recorded system events."
        whyUseful="Confirms the platform is healthy using real backend measurements rather than static placeholders."
      />

      <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
        {health.data && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Backend</span>
                <Activity className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-xl font-semibold text-white mt-2 capitalize">
                {health.data.components.backend.status}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Env: {health.data.environment}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>SQLite</span>
                <Database className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-xl font-semibold text-white mt-2 capitalize">
                {health.data.components.sqlite.status}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Qdrant Local</span>
                <Database className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-xl font-semibold text-white mt-2 capitalize">
                {health.data.components.qdrant.status}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Collections: {health.data.components.qdrant.collections_count ?? 0}
              </p>
            </div>
          </div>
        )}

        {isForbidden && (
          <div className="rounded-xl border border-amber-800/60 bg-amber-950/30 p-4 flex items-center gap-3 text-sm text-amber-200">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <span>Detailed monitoring summary requires administrator role (403).</span>
          </div>
        )}

        {summary.data && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
                <p className="text-xs text-slate-400">Indexed Documents</p>
                <p className="text-3xl font-semibold text-white mt-1">
                  {summary.data.documents_count}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
                <p className="text-xs text-slate-400">Total Chunks (Parent + Child)</p>
                <p className="text-3xl font-semibold text-white mt-1">{summary.data.chunks_count}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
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
            <DevPanel title="Monitoring Summary JSON" endpoint="GET /api/monitoring/summary" data={summary.data} />
          </>
        )}
        <DevPanel title="Health Response JSON" endpoint="GET /api/health" data={health.data ?? {}} />
      </div>
    </div>
  );
}
