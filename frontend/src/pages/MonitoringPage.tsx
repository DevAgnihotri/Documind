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
        whatDoesThisDo="See the real-time health of the backend, database, vector storage, and recorded audit events."
        whyUseful="Provides trustworthy operational visibility using live API measurements."
      />

      <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
        {health.data && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="dm-card dm-card-hover rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#526581]">
                <span>Backend</span>
                <Activity className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-bold text-[#172B4D] mt-2 capitalize">
                {health.data.components.backend.status}
              </p>
              <p className="text-xs text-[#8293AA] mt-0.5">Env: {health.data.environment}</p>
            </div>
            <div className="dm-card dm-card-hover rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#526581]">
                <span>SQLite</span>
                <Database className="w-4 h-4 text-[#0176D3]" />
              </div>
              <p className="text-2xl font-bold text-[#172B4D] mt-2 capitalize">
                {health.data.components.sqlite.status}
              </p>
            </div>
            <div className="dm-card dm-card-hover rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#526581]">
                <span>Qdrant Local</span>
                <Database className="w-4 h-4 text-[#8B5CF6]" />
              </div>
              <p className="text-2xl font-bold text-[#172B4D] mt-2 capitalize">
                {health.data.components.qdrant.status}
              </p>
              <p className="text-xs text-[#8293AA] mt-0.5">
                Collections: {health.data.components.qdrant.collections_count ?? 0}
              </p>
            </div>
          </div>
        )}

        {isForbidden && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center gap-3 text-sm text-amber-800">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <span>Detailed monitoring summary requires administrator role (403).</span>
          </div>
        )}

        {summary.data && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#0176D3] to-[#2563EB] text-white p-5 shadow-md shadow-blue-500/20">
                <p className="text-xs font-medium text-blue-100">Indexed Documents</p>
                <p className="text-4xl font-bold mt-1">{summary.data.documents_count}</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] text-white p-5 shadow-md shadow-violet-500/20">
                <p className="text-xs font-medium text-violet-100">Total Chunks (Parent + Child)</p>
                <p className="text-4xl font-bold mt-1">{summary.data.chunks_count}</p>
              </div>
            </div>

            <div className="dm-card rounded-2xl p-5">
              <h3 className="text-sm font-bold text-[#172B4D] mb-3">Recent Audit Events</h3>
              {summary.data.recent_audit_events.length === 0 ? (
                <p className="text-sm text-[#526581]">No audit events recorded yet.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {summary.data.recent_audit_events.map((a, i) => (
                    <li key={i} className="text-[#526581]">
                      <span className="font-mono text-xs font-semibold text-[#0176D3]">
                        {a.username}
                      </span>{" "}
                      · {a.action} · {a.decision} ({a.reason})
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
