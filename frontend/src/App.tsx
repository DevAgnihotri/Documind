import { useQuery } from "@tanstack/react-query";
import { Activity, Database, FileText, ShieldCheck } from "lucide-react";
import { fetchHealth } from "./lib/api";

export function App() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
    refetchInterval: 15000,
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      <aside className="w-64 border-r border-slate-800 bg-slate-900/60 p-5 flex flex-col gap-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">DocuMind</h1>
          <p className="text-xs text-slate-400 mt-1">Nexora Technologies Pvt. Ltd.</p>
        </div>
        <nav className="flex flex-col gap-2 text-sm">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-slate-800 text-white font-medium">
            <Activity className="w-4 h-4 text-sky-400" />
            System Status
          </div>
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-md text-slate-400">
            <FileText className="w-4 h-4" />
            Document Library (Phase 3+)
          </div>
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-md text-slate-400">
            <ShieldCheck className="w-4 h-4" />
            Access Control (Phase 4+)
          </div>
        </nav>
      </aside>

      <main className="flex-1 p-8 max-w-4xl">
        <header className="mb-8">
          <h2 className="text-2xl font-semibold text-white">Platform Foundation</h2>
          <p className="text-sm text-slate-400 mt-1">
            Live backend, SQLite, and Qdrant local vector storage health status.
          </p>
        </header>

        {isLoading && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-300">
            Checking backend and storage health...
          </div>
        )}

        {isError && (
          <div className="rounded-lg border border-red-900/60 bg-red-950/40 p-6 text-sm text-red-200">
            Failed to reach backend: {error instanceof Error ? error.message : "Unknown error"}
          </div>
        )}

        {data && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-slate-400">Backend</span>
                <Activity className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="mt-3 text-lg font-semibold text-white capitalize">
                {data.components.backend.status}
              </p>
              <p className="text-xs text-slate-400 mt-1">Env: {data.environment}</p>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-slate-400">SQLite</span>
                <Database className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="mt-3 text-lg font-semibold text-white capitalize">
                {data.components.sqlite.status}
              </p>
              <p className="text-xs text-slate-400 mt-1 truncate">
                {data.components.sqlite.path ?? data.components.sqlite.error}
              </p>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-slate-400">Qdrant Local</span>
                <Database className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="mt-3 text-lg font-semibold text-white capitalize">
                {data.components.qdrant.status}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Collections: {data.components.qdrant.collections_count ?? 0}
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
