import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { api, type RetrievalResult } from "../lib/api";
import { DevPanel } from "../components/DevPanel";
import { PageIntro } from "../components/PageIntro";

export function InspectorPage() {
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
    <div className="flex flex-col h-full min-h-0 max-w-6xl w-full mx-auto gap-4">
      <PageIntro
        title="Pipeline Inspector"
        subtitle="Test live authorized hybrid retrieval (Semantic Qdrant + SQLite FTS5 BM25 + RRF)."
        whatDoesThisDo="Understand how DocuMind processes a search request. Compare semantic vector scores, BM25 keyword scores, and fused Reciprocal Rank Fusion (RRF) scores."
        whyUseful="Helps diagnose why a document ranked higher or lower before calling the LLM."
      />

      <form onSubmit={runSearch} className="shrink-0 flex flex-wrap gap-2.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 min-w-[260px] rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
        />
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as "hybrid" | "semantic" | "keyword")}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white"
        >
          <option value="hybrid">Hybrid (RRF)</option>
          <option value="semantic">Semantic (Qdrant)</option>
          <option value="keyword">Keyword (FTS5)</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-xs font-medium text-white cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          {loading ? "Searching..." : "Run Search"}
        </button>
      </form>

      {error && (
        <div className="shrink-0 rounded-lg border border-red-900/60 bg-red-950/40 p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
        {result && (
          <>
            <p className="shrink-0 text-xs text-slate-400">
              Latencies: semantic {result.latencies_ms.semantic_ms ?? 0} ms · keyword{" "}
              {result.latencies_ms.keyword_ms ?? 0} ms · RRF {result.latencies_ms.rrf_ms ?? 0} ms ·
              total {result.latencies_ms.total_ms ?? 0} ms
            </p>
            <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-slate-800 bg-slate-900/50">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-900 border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Doc ID</th>
                    <th className="px-4 py-3">Dept</th>
                    <th className="px-4 py-3">Sem Score</th>
                    <th className="px-4 py-3">KW Score</th>
                    <th className="px-4 py-3">RRF Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {result.final_chunks.map((c) => (
                    <tr key={c.chunk_uid} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3 text-slate-300">{c.rrf_rank ?? "-"}</td>
                      <td className="px-4 py-3 font-mono text-sky-300">{c.doc_id}</td>
                      <td className="px-4 py-3 text-slate-300">{c.department}</td>
                      <td className="px-4 py-3 text-slate-300">
                        {c.semantic_score != null ? c.semantic_score.toFixed(4) : "-"}
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {c.keyword_score != null ? c.keyword_score.toFixed(4) : "-"}
                      </td>
                      <td className="px-4 py-3 text-emerald-300">{c.rrf_score.toFixed(5)}</td>
                    </tr>
                  ))}
                  {result.final_chunks.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400 text-sm">
                        No authorized candidates found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <DevPanel title="Retrieval Result JSON" endpoint="POST /api/retrieval/search" data={result} />
          </>
        )}
        {!result && !loading && (
          <div className="flex-1 flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900/40 text-sm text-slate-400">
            Click Run Search to inspect live retrieval rankings and scores.
          </div>
        )}
      </div>
    </div>
  );
}
