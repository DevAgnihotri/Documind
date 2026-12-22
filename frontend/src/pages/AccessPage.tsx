import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";

export function AccessPage() {
  const { user } = useAuth();
  const { data: users, isLoading, isError, error } = useQuery({
    queryKey: ["auth-users"],
    queryFn: api.users,
    retry: false,
  });

  const isForbidden = error instanceof ApiError && error.status === 403;

  return (
    <div className="max-w-5xl space-y-5">
      <header>
        <h2 className="text-xl font-semibold text-white">Access Management</h2>
        <p className="text-xs text-slate-400 mt-1">
          Server-enforced RBAC/ABAC identity context and authorized user directory.
        </p>
      </header>

      {user && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="text-xs">
            <p className="text-white font-medium">
              Current Session: {user.username} ({user.role})
            </p>
            <p className="text-slate-400 mt-0.5">
              Department: {user.department} · Region: {user.region}
            </p>
          </div>
        </div>
      )}

      {isLoading && <p className="text-sm text-slate-400">Loading user directory...</p>}

      {isForbidden && (
        <div className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-4 flex items-center gap-3 text-xs text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            Access denied (403). Viewing the user directory requires manager or administrator role.
          </span>
        </div>
      )}

      {isError && !isForbidden && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/40 p-4 text-xs text-red-200">
          {error instanceof Error ? error.message : "Failed to load users"}
        </div>
      )}

      {users && (
        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/50">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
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
                <tr key={u.username}>
                  <td className="px-4 py-2.5 font-mono text-sky-300">{u.username}</td>
                  <td className="px-4 py-2.5 text-slate-100">{u.full_name ?? "-"}</td>
                  <td className="px-4 py-2.5 text-slate-300">{u.role}</td>
                  <td className="px-4 py-2.5 text-slate-300">{u.department}</td>
                  <td className="px-4 py-2.5 text-slate-400">{u.region}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
