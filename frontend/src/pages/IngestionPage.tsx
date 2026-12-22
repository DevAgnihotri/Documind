import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { api } from "../lib/api";
import { DevPanel } from "../components/DevPanel";
import { PageIntro } from "../components/PageIntro";

export function IngestionPage() {
  const qc = useQueryClient();
  const [selectedJob, setSelectedJob] = useState<string | null>(null);

  const { data: jobs, isLoading, isError, error } = useQuery({
    queryKey: ["ingestion-jobs"],
    queryFn: api.ingestionJobs,
    refetchInterval: 5000,
  });

  const { data: jobDetail } = useQuery({
    queryKey: ["ingestion-job", selectedJob],
    queryFn: () => api.ingestionJobDetail(selectedJob!),
    enabled: Boolean(selectedJob),
  });

  const runMutation = useMutation({
    mutationFn: () => api.runIngestion("./data/synthetic"),
    onSuccess: (res) => {
      setSelectedJob(res.job_uid);
      void qc.invalidateQueries({ queryKey: ["ingestion-jobs"] });
    },
  });

  return (
    <div className="flex flex-col h-full min-h-0 max-w-6xl w-full mx-auto gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 shrink-0">
        <div className="flex-1 min-w-[260px]">
          <PageIntro
            title="Ingestion Monitor"
            subtitle="Live ingestion job history, duplicate skipping, chunk creation, and per-file errors."
            whatDoesThisDo="See how PDF, DOCX, TXT, and CSV files enter the system. Track processed files, SHA-256 skipped duplicates, failures, and created chunks."
            whyUseful="Ensures incremental re-indexing stays accurate without creating duplicate vectors."
          />
        </div>
        <button
          type="button"
          onClick={() => runMutation.mutate()}
          disabled={runMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-xs font-medium text-white cursor-pointer shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          {runMutation.isPending ? "Starting..." : "Run Incremental Ingestion"}
        </button>
      </div>

      {runMutation.isError && (
        <div className="shrink-0 rounded-lg border border-red-900/60 bg-red-950/40 p-3 text-xs text-red-200">
          {runMutation.error instanceof Error ? runMutation.error.message : "Failed to start job"}
        </div>
      )}

      {isLoading && <p className="text-sm text-slate-400">Loading ingestion jobs...</p>}
      {isError && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/40 p-4 text-sm text-red-200">
          {error instanceof Error ? error.message : "Failed to load jobs"}
        </div>
      )}

      {!isLoading && !isError && (
        <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-slate-800 bg-slate-900/50">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-900 border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Job ID</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Processed</th>
                  <th className="px-4 py-3">Skipped</th>
                  <th className="px-4 py-3">Failed</th>
                  <th className="px-4 py-3">Chunks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(jobs ?? []).map((j) => (
                  <tr
                    key={j.job_uid}
                    onClick={() => setSelectedJob(j.job_uid)}
                    className={`hover:bg-slate-800/50 cursor-pointer ${
                      selectedJob === j.job_uid ? "bg-blue-600/10" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-sky-300">{j.job_uid.slice(0, 12)}…</td>
                    <td className="px-4 py-3 text-slate-200 capitalize">{j.status}</td>
                    <td className="px-4 py-3 text-slate-300">{j.total_files}</td>
                    <td className="px-4 py-3 text-emerald-300">{j.processed_files}</td>
                    <td className="px-4 py-3 text-slate-400">{j.skipped_duplicates}</td>
                    <td className="px-4 py-3 text-red-300">{j.failed_files}</td>
                    <td className="px-4 py-3 text-slate-200">{j.chunks_created}</td>
                  </tr>
                ))}
                {(jobs ?? []).length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400 text-sm">
                      No ingestion jobs recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {jobDetail && (
            <div className="shrink-0 rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-xs space-y-2">
              <h3 className="text-sm font-medium text-white">Job Details: {jobDetail.job_uid}</h3>
              <p className="text-slate-400">
                Status: <span className="text-slate-200">{jobDetail.status}</span> · Errors:{" "}
                {jobDetail.errors.length}
              </p>
              {jobDetail.errors.length > 0 && (
                <ul className="space-y-1 text-red-300">
                  {jobDetail.errors.map((e, i) => (
                    <li key={`${e.doc_id}-${i}`}>
                      {e.doc_id}: {e.error}
                    </li>
                  ))}
                </ul>
              )}
              <DevPanel title="Job Detail JSON" endpoint={`GET /api/ingestion/jobs/${jobDetail.job_uid}`} data={jobDetail} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
