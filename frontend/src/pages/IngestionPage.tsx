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
            whatDoesThisDo="See how PDF, DOCX, TXT, and CSV files enter DocuMind. Track processed files, SHA-256 skipped duplicates, failures, and created chunks."
            whyUseful="Ensures incremental re-indexing stays accurate without creating duplicate vectors."
          />
        </div>
        <button
          type="button"
          onClick={() => runMutation.mutate()}
          disabled={runMutation.isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0176D3] to-[#2563EB] hover:from-[#0B5CAB] hover:to-[#1D4ED8] disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white shadow-sm cursor-pointer shrink-0"
        >
          <Play className="w-4 h-4" />
          {runMutation.isPending ? "Starting..." : "Run Incremental Ingestion"}
        </button>
      </div>

      {runMutation.isError && (
        <div className="shrink-0 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          {runMutation.error instanceof Error ? runMutation.error.message : "Failed to start job"}
        </div>
      )}

      {isLoading && <p className="text-sm text-[#526581]">Loading ingestion jobs...</p>}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error instanceof Error ? error.message : "Failed to load jobs"}
        </div>
      )}

      {!isLoading && !isError && (
        <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto dm-card rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[#F8FAFF] border-b border-slate-200 text-xs text-[#526581] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">Job ID</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Total</th>
                  <th className="px-4 py-3.5">Processed</th>
                  <th className="px-4 py-3.5">Skipped</th>
                  <th className="px-4 py-3.5">Failed</th>
                  <th className="px-4 py-3.5">Chunks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(jobs ?? []).map((j) => (
                  <tr
                    key={j.job_uid}
                    onClick={() => setSelectedJob(j.job_uid)}
                    className={`hover:bg-[#F0F7FF] cursor-pointer transition-colors ${
                      selectedJob === j.job_uid ? "bg-[#EAF4FF]" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0176D3]">
                      {j.job_uid.slice(0, 12)}…
                    </td>
                    <td className="px-4 py-3 text-[#172B4D] capitalize font-medium">{j.status}</td>
                    <td className="px-4 py-3 text-[#526581]">{j.total_files}</td>
                    <td className="px-4 py-3 text-emerald-600 font-semibold">{j.processed_files}</td>
                    <td className="px-4 py-3 text-[#526581]">{j.skipped_duplicates}</td>
                    <td className="px-4 py-3 text-red-600 font-semibold">{j.failed_files}</td>
                    <td className="px-4 py-3 text-[#172B4D] font-medium">{j.chunks_created}</td>
                  </tr>
                ))}
                {(jobs ?? []).length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#526581]">
                      No ingestion jobs recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {jobDetail && (
            <div className="shrink-0 dm-card rounded-2xl p-4 text-sm space-y-2">
              <h3 className="text-sm font-bold text-[#172B4D]">Job Details: {jobDetail.job_uid}</h3>
              <p className="text-xs text-[#526581]">
                Status: <span className="text-[#172B4D] font-semibold">{jobDetail.status}</span> ·
                Errors: {jobDetail.errors.length}
              </p>
              {jobDetail.errors.length > 0 && (
                <ul className="space-y-1 text-xs text-red-700">
                  {jobDetail.errors.map((e, i) => (
                    <li key={`${e.doc_id}-${i}`}>
                      {e.doc_id}: {e.error}
                    </li>
                  ))}
                </ul>
              )}
              <DevPanel
                title="Job Detail JSON"
                endpoint={`GET /api/ingestion/jobs/${jobDetail.job_uid}`}
                data={jobDetail}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
