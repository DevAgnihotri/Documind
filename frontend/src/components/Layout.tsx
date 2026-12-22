import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  FileText,
  GitBranch,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../lib/auth";

const navItems = [
  { to: "/", label: "AI Workspace", icon: MessageSquare },
  { to: "/documents", label: "Document Library", icon: FileText },
  { to: "/ingestion", label: "Ingestion Monitor", icon: Database },
  { to: "/inspector", label: "Pipeline Inspector", icon: GitBranch },
  { to: "/access", label: "Access Management", icon: ShieldCheck },
  { to: "/evaluation", label: "Evaluation Centre", icon: BarChart3 },
  { to: "/monitoring", label: "Monitoring", icon: Activity },
  { to: "/settings", label: "System Settings", icon: Settings },
];

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      <aside className="w-64 shrink-0 border-r border-slate-800 bg-slate-900/70 flex flex-col justify-between">
        <div className="p-5">
          <div className="flex items-center gap-2.5 mb-6">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-sky-400" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white leading-none">
                DocuMind
              </h1>
              <p className="text-[11px] text-slate-400 mt-1">Nexora Technologies</p>
            </div>
          </div>

          <nav className="flex flex-col gap-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                    isActive
                      ? "bg-sky-500/15 text-sky-300 font-medium border border-sky-500/25"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-900/90">
          {user && (
            <div className="mb-3">
              <p className="text-xs font-medium text-white truncate">{user.username}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {user.role} · {user.department} · {user.region}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-6 lg:p-8 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
