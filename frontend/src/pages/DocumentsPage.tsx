import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { DevPanel } from "../components/DevPanel";
import { PageIntro } from "../components/PageIntro";

const DEPARTMENTS = ["", "Finance", "Human Resources", "Engineering", "Sales", "Operations"];

export function DocumentsPage() {
  const [department, setDepartment] = useState("");
  const [includeNonApproved, setIncludeNonApproved] = useState(false);
  const [search, setSearch] = useState("");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["documents", department, includeNonApproved],
    queryFn: () =>
      api.documents({
        department: department || undefined,
        include_non_approved: includeNonApproved,
      }),
  });

  const filtered = (data ?? []).filter((d) => {
    const s = search.trim().toLowerCase();
    if (!s) return true;
    return (
      d.doc_id.toLowerCase().includes(s) ||
      d.title.toLowerCase().includes(s) ||
      (d.policy_id ?? "").toLowerCase().includes(s)
    );
  });

  return (
    <div className="flex flex-col h-full min-h-0 max-w-6xl w-full mx-auto gap-4">
      <PageIntro
        title="Document Library"
        subtitle="Showing only documents authorized by backend RBAC/ABAC policy."
        whatDoesThisDo="Browse documents stored in DocuMind with their departments, versions, types, statuses, and classifications."
        whyUseful="Confirms which files are indexed and that employees only see documents allowed by their role and department."
      />

      <div className="shrink-0 flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by ID, policy ID, or title..."
          className="w-72 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-[#172B4D] shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#0176D3]"
        />
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#172B4D] shadow-2xs focus:outline-none focus:border-[#0176D3]"
        >
          {DEPARTMENTS.map((d) => (
            <option key={d || "all"} value={d}>
              {d || "All Authorized Departments"}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#526581]">
          <input
            type="checkbox"
            checked={includeNonApproved}
            onChange={(e) => setIncludeNonApproved(e.target.checked)}
            className="rounded border-slate-300 accent-[#0176D3]"
          />
          Include superseded/non-approved
        </label>
        <span className="text-xs font-semibold text-[#0B5CAB] bg-[#EAF4FF] px-3 py-1 rounded-full ml-auto">
          {filtered.length} document(s)
        </span>
      </div>

      {isLoading && <p className="text-sm text-[#526581]">Loading authorized documents...</p>}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error instanceof Error ? error.message : "Failed to load documents"}
        </div>
      )}

      {!isLoading && !isError && (
        <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto dm-card rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[#F8FAFF] border-b border-slate-200 text-xs text-[#526581] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">Doc ID</th>
                  <th className="px-4 py-3.5">Title</th>
                  <th className="px-4 py-3.5">Department</th>
                  <th className="px-4 py-3.5">Format</th>
                  <th className="px-4 py-3.5">Version</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((doc) => (
                  <tr key={doc.doc_id} className="hover:bg-[#F0F7FF] transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0176D3]">
                      {doc.doc_id}
                    </td>
                    <td className="px-4 py-3 text-[#172B4D] font-medium">{doc.title}</td>
                    <td className="px-4 py-3 text-[#526581]">{doc.department}</td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold text-[#526581]">
                      {doc.format}
                    </td>
                    <td className="px-4 py-3 text-[#526581]">{doc.version}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          doc.status === "approved"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {doc.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#526581] capitalize">{doc.classification}</td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#526581]">
                      No authorized documents match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <DevPanel title="Documents API Response" endpoint="GET /api/documents" data={filtered.slice(0, 10)} />
        </div>
      )}
    </div>
  );
}
