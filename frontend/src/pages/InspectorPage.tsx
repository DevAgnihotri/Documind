import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { api, type RetrievalResult } from "../lib/api";
import { useAuth } from "../lib/auth";

export function InspectorPage() {
  const { lastAsk } = useAuth();
  const [query, setQuery] = useState("What is the current enterprise refund policy?");
  const [mode, setMode] = useState<"hybrid" | "semantic" | "keyword">("hybrid");
  const [result, setResult] = useState<RetrievalResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.search(query, mode, 6);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Retrieval search failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl space-y-6">
      <header>
        <h2 className="text-xl font-semibold text-white">Pipeline Inspector</h2>
        <p className="text-xs text-slate-400 mt-1">
          Inspect the latest LangGraph workflow trace and test live authorized hybrid retrieval.
        </p>
      </header>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5 space-y-4">
        <h3 className="text-sm font-medium text-white">Last AI Workspace Query Trace</h3>
        {!lastAsk ? (
          <p className="text-xs text-slate-400">
            No query executed in this session yet. Ask a question in AI Workspace to inspect its LangGraph trace.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="rounded bg-slate-950 border border-slate-800 p-3">
                <p className="text-slate-400">Intent</p>
                <p className="text-white font-medium mt-1">{lastAsk.pipeline.intent ?? "N/A"}</p>
              </div>
              <div className="rounded bg-slate-950 border border-slate-800 p-3">
                <p className="text-slate-400">Semantic / Keyword</p>
                <p className="text-white font-medium mt-1">
                  {lastAsk.pipeline.semantic_count ?? 0} / {lastAsk.pipeline.keyword_count ?? 0}
                </p>
              </div>
              <div className="rounded bg-slate-950 border border-slate-800 p-3">
                <p className="text-slate-400">RRF Candidates</p>
                <p className="text-white font-medium mt-1">{lastAsk.pipeline.rrf_count ?? 0}</p>
              </div>
              <div className="rounded bg-slate-950 border border-slate-800 p-3">
                <p className="text-slate-400">Context Tokens</p>
                <p className="text-white font-medium mt-1">{lastAsk.pipeline.tokens_used ?? 0}</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-2 pr-4">Node</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Duration (ms)</th>
                    <th className="py-2">Result Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {lastAsk.node_trace.map((n, i) => (
                    <tr key={`${n.node}-${i}`}>
                      <td className="py-2 pr-4 font-mono text-sky-300">{n.node}</td>
                      <td className="py-2 pr-4 text-slate-200">{n.status}</td>
                      <td className="py-2 pr-4 text-slate-300">{n.duration_ms}</td>
                      <td className="py-2 text-slate-300">{n.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5 space-y-4">
        <h3 className="text-sm font-medium text-white">Live Retrieval Tester</h3>
        <form onSubmit={runSearch} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 min-w-[240px] rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
          />
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as "hybrid" | "semantic" | "keyword")}
            className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="hybrid">Hybrid (RRF)</option>
            <option value="semantic">Semantic (Qdrant)</option>
            <option value="keyword">Keyword (FTS5)</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 text-xs font-medium text-white cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            {loading ? "Searching..." : "Run Search"}
          </button>
        </form>

        {error && (
          <div className="rounded border border-red-900/60 bg-red-950/40 p-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">
              Latencies: semantic {result.latencies_ms.semantic_ms ?? 0} ms · keyword{" "}
              {result.latencies_ms.keyword_ms ?? 0} ms · RRF {result.latencies_ms.rrf_ms ?? 0} ms ·
              total {result.latencies_ms.total_ms ?? 0} ms
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-2 pr-3">Rank</th>
                    <th className="py-2 pr-3">Doc ID</th>
                    <th className="py-2 pr-3">Dept</th>
                    <th className="py-2 pr-3">Sem Score</th>
                    <th className="py-2 pr-3">KW Score</th>
                    <th className="py-2">RRF Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {result.final_chunks.map((c) => (
                    <tr key={c.chunk_uid}>
                      <td className="py-2 pr-3 text-slate-300">{c.rrf_rank ?? "-"}</td>
                      <td className="py-2 pr-3 font-mono text-sky-300">{c.doc_id}</td>
                      <td className="py-2 pr-3 text-slate-300">{c.department}</td>
                      <td className="py-2 pr-3 text-slate-300">
                        {c.semantic_score != null ? c.semantic_score.toFixed(4) : "-"}
                      </td>
                      <td className="py-2 pr-3 text-slate-300">
                        {c.keyword_score != null ? c.keyword_score.toFixed(4) : "-"}
                      </td>
                      <td className="py-2 text-emerald-300">{c.rrf_score.toFixed(5)}</td>
                    </tr>
                  ))}
                  {result.final_chunks.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-slate-400">
                        No authorized candidates found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
