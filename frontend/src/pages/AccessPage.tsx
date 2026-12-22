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
        <div className="shrink-0 dm-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-sm">
            <p className="text-[#172B4D] font-bold">
              Current Session: {user.username} ({user.role})
            </p>
            <p className="text-xs text-[#526581] mt-0.5">
              Department: {user.department} · Region: {user.region}
            </p>
          </div>
        </div>
      )}

      {isLoading && <p className="text-sm text-[#526581]">Loading user directory...</p>}

      {isForbidden && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center gap-3 text-sm text-amber-800">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>Access denied (403). Viewing the user directory requires manager or administrator role.</span>
        </div>
      )}

      {isError && !isForbidden && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error instanceof Error ? error.message : "Failed to load users"}
        </div>
      )}

      {users && (
        <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto dm-card rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[#F8FAFF] border-b border-slate-200 text-xs text-[#526581] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">Username</th>
                  <th className="px-4 py-3.5">Full Name</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Department</th>
                  <th className="px-4 py-3.5">Region</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.username} className="hover:bg-[#F0F7FF] transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0176D3]">
                      {u.username}
                    </td>
                    <td className="px-4 py-3 text-[#172B4D] font-medium">{u.full_name ?? "-"}</td>
                    <td className="px-4 py-3 text-[#526581] capitalize">{u.role}</td>
                    <td className="px-4 py-3 text-[#526581]">{u.department}</td>
                    <td className="px-4 py-3 text-[#8293AA]">{u.region}</td>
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
