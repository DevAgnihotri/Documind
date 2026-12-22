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
        whatDoesThisDo="Compare semantic vector scores, BM25 keyword scores, and fused Reciprocal Rank Fusion (RRF) scores side by side."
        whyUseful="Helps diagnose why a document ranked higher or lower before calling the LLM."
      />

      <form onSubmit={runSearch} className="shrink-0 flex flex-wrap gap-2.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 min-w-[260px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#172B4D] shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#0176D3]"
        />
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as "hybrid" | "semantic" | "keyword")}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172B4D] shadow-2xs"
        >
          <option value="hybrid">Hybrid (RRF)</option>
          <option value="semantic">Semantic (Qdrant)</option>
          <option value="keyword">Keyword (FTS5)</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0176D3] to-[#2563EB] hover:from-[#0B5CAB] hover:to-[#1D4ED8] disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white shadow-sm cursor-pointer"
        >
          <Search className="w-4 h-4" />
          {loading ? "Searching..." : "Run Search"}
        </button>
      </form>

      {error && (
        <div className="shrink-0 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
        {result && (
          <>
            <p className="shrink-0 text-xs font-medium text-[#526581]">
              Latencies: semantic <strong className="text-[#172B4D]">{result.latencies_ms.semantic_ms ?? 0} ms</strong> ·
              keyword <strong className="text-[#172B4D]">{result.latencies_ms.keyword_ms ?? 0} ms</strong> ·
              RRF <strong className="text-[#172B4D]">{result.latencies_ms.rrf_ms ?? 0} ms</strong> ·
              total <strong className="text-[#0176D3]">{result.latencies_ms.total_ms ?? 0} ms</strong>
            </p>
            <div className="flex-1 min-h-0 overflow-auto dm-card rounded-2xl">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 bg-[#F8FAFF] border-b border-slate-200 text-xs text-[#526581] uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5">Rank</th>
                    <th className="px-4 py-3.5">Doc ID</th>
                    <th className="px-4 py-3.5">Dept</th>
                    <th className="px-4 py-3.5">Sem Score</th>
                    <th className="px-4 py-3.5">KW Score</th>
                    <th className="px-4 py-3.5">RRF Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.final_chunks.map((c) => (
                    <tr key={c.chunk_uid} className="hover:bg-[#F0F7FF] transition-colors">
                      <td className="px-4 py-3 text-[#526581] font-medium">{c.rrf_rank ?? "-"}</td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0176D3]">
                        {c.doc_id}
                      </td>
                      <td className="px-4 py-3 text-[#526581]">{c.department}</td>
                      <td className="px-4 py-3 text-[#526581]">
                        {c.semantic_score != null ? c.semantic_score.toFixed(4) : "-"}
                      </td>
                      <td className="px-4 py-3 text-[#526581]">
                        {c.keyword_score != null ? c.keyword_score.toFixed(4) : "-"}
                      </td>
                      <td className="px-4 py-3 text-emerald-600 font-semibold">
                        {c.rrf_score.toFixed(5)}
                      </td>
                    </tr>
                  ))}
                  {result.final_chunks.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-[#526581]">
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
          <div className="flex-1 flex items-center justify-center dm-card rounded-2xl text-sm text-[#526581]">
            Click Run Search to inspect live retrieval rankings and scores.
          </div>
        )}
      </div>
    </div>
  );
}
