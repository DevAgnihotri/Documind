import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";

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
    <div className="max-w-6xl space-y-5">
      <header>
        <h2 className="text-xl font-semibold text-white">Document Library</h2>
        <p className="text-xs text-slate-400 mt-1">
          Showing only documents authorized by backend RBAC/ABAC policy.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by ID, policy ID, or title..."
          className="w-64 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-sky-500"
        />
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-sky-500"
        >
          {DEPARTMENTS.map((d) => (
            <option key={d || "all"} value={d}>
              {d || "All Authorized Departments"}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={includeNonApproved}
            onChange={(e) => setIncludeNonApproved(e.target.checked)}
            className="rounded border-slate-600"
          />
          Include superseded/non-approved
        </label>
        <span className="text-xs text-slate-400 ml-auto">{filtered.length} document(s)</span>
      </div>

      {isLoading && <p className="text-sm text-slate-400">Loading authorized documents...</p>}
      {isError && (
        <div className="rounded-md border border-red-900/60 bg-red-950/40 p-4 text-xs text-red-200">
          {error instanceof Error ? error.message : "Failed to load documents"}
        </div>
      )}

      {!isLoading && !isError && (
        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/50">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Doc ID</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((doc) => (
                <tr key={doc.doc_id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-mono text-sky-300">{doc.doc_id}</td>
                  <td className="px-4 py-2.5 text-slate-100">{doc.title}</td>
                  <td className="px-4 py-2.5 text-slate-300">{doc.department}</td>
                  <td className="px-4 py-2.5 uppercase text-slate-400">{doc.format}</td>
                  <td className="px-4 py-2.5 text-slate-300">{doc.version}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        doc.status === "approved"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {doc.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">{doc.classification}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                    No authorized documents match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
