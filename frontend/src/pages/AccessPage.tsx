import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { DevPanel } from "../components/DevPanel";
import { PageIntro } from "../components/PageIntro";

export function AccessPage() {
  const { user } = useAuth();
  const { data: users, isLoading, isError, error } = useQuery({
    queryKey: ["auth-users"],
    queryFn: api.users,
    retry: false,
  });

  const isForbidden = error instanceof ApiError && error.status === 403;

  return (
    <div className="flex flex-col h-full min-h-0 max-w-5xl w-full mx-auto gap-4">
      <PageIntro
        title="Access Management"
        subtitle="Server-enforced RBAC/ABAC identity context and authorized user directory."
        whatDoesThisDo="See users, their roles, departments, and regions that control which documents they can access."
        whyUseful="Confirms access enforcement is handled on the backend (employees receive HTTP 403 when trying to list users)."
      />

      {user && (
        <div className="shrink-0 rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="text-sm">
            <p className="text-white font-medium">
              Current Session: {user.username} ({user.role})
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Department: {user.department} · Region: {user.region}
            </p>
          </div>
        </div>
      )}

      {isLoading && <p className="text-sm text-slate-400">Loading user directory...</p>}

      {isForbidden && (
        <div className="rounded-xl border border-amber-800/60 bg-amber-950/30 p-4 flex items-center gap-3 text-sm text-amber-200">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>Access denied (403). Viewing the user directory requires manager or administrator role.</span>
        </div>
      )}

      {isError && !isForbidden && (
        <div className="rounded-xl border border-red-900/60 bg-red-950/40 p-4 text-sm text-red-200">
          {error instanceof Error ? error.message : "Failed to load users"}
        </div>
      )}

      {users && (
        <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-slate-800 bg-slate-900/50">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-900 border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Region</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u.username} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-sky-300">{u.username}</td>
                    <td className="px-4 py-3 text-slate-100">{u.full_name ?? "-"}</td>
                    <td className="px-4 py-3 text-slate-300 capitalize">{u.role}</td>
                    <td className="px-4 py-3 text-slate-300">{u.department}</td>
                    <td className="px-4 py-3 text-slate-400">{u.region}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DevPanel title="Users Directory JSON" endpoint="GET /api/auth/users" data={users} />
        </div>
      )}
    </div>
  );
}
