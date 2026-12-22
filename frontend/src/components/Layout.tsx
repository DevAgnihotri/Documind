import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  Cpu,
  Database,
  FileText,
  GitBranch,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { GuidedTour } from "./GuidedTour";

const navItems = [
  { to: "/", label: "AI Workspace", icon: MessageSquare },
  { to: "/documents", label: "Document Library", icon: FileText },
  { to: "/ingestion", label: "Ingestion Monitor", icon: Database },
  { to: "/inspector", label: "Pipeline Inspector", icon: GitBranch },
  { to: "/dev-ops", label: "Dev Operations Centre", icon: Workflow },
  { to: "/access", label: "Access Management", icon: ShieldCheck },
  { to: "/evaluation", label: "Evaluation Centre", icon: BarChart3 },
  { to: "/monitoring", label: "Monitoring", icon: Activity },
  { to: "/settings", label: "System Settings", icon: Settings },
  { to: "/about", label: "About Project", icon: BookOpen },
];

export function Layout() {
  const { user, logout, devMode, setDevMode, setTourOpen } = useAuth();
  const [lastCheck, setLastCheck] = useState<string>("");
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const health = useQuery({
    queryKey: ["header-health"],
    queryFn: async () => {
      const t0 = performance.now();
      const data = await api.health();
      setLatencyMs(Math.round(performance.now() - t0));
      setLastCheck(new Date().toLocaleTimeString());
      return data;
    },
    refetchInterval: 15000,
    retry: 1,
  });

  const isOnline = health.data?.status === "healthy";
  const isError = health.isError;
  const isConnecting = health.isLoading;

  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 flex">
      {/* Fixed Sidebar */}
      <aside className="w-68 shrink-0 border-r border-slate-800/90 bg-slate-900/80 flex flex-col justify-between overflow-hidden">
        <div className="p-5 flex-1 min-h-0 flex flex-col">
          <div className="flex items-center gap-3 mb-6 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center shadow-inner">
              <Cpu className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white leading-none">
                DocuMind
              </h1>
              <p className="text-xs text-slate-400 mt-1">Nexora Technologies</p>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto flex flex-col gap-1 pr-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm transition-all ${
                    isActive
                      ? "bg-blue-600/20 text-sky-200 font-medium border border-blue-500/35 shadow-sm"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-900/95 shrink-0">
          {user && (
            <div className="mb-3">
              <p className="text-sm font-medium text-white truncate">{user.username}</p>
              <p className="text-xs text-slate-400 mt-0.5 capitalize">
                {user.role} · {user.department}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Column: Fixed Header + Internal Scrollable Content */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <header className="h-14 shrink-0 border-b border-slate-800/90 bg-slate-900/60 px-6 flex items-center justify-between gap-4">
          {/* Real Backend Health Indicator */}
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
              isConnecting
                ? "border-slate-700 bg-slate-800 text-slate-300"
                : isOnline
                  ? "border-emerald-700/50 bg-emerald-950/40 text-emerald-300"
                  : "border-red-800/60 bg-red-950/40 text-red-300"
            }`}
            title={
              isOnline
                ? `SQLite: ${health.data?.components.sqlite.status} | Qdrant: ${health.data?.components.qdrant.status}`
                : "Backend unreachable"
            }
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isConnecting
                  ? "bg-slate-400 animate-pulse"
                  : isOnline
                    ? "bg-emerald-400"
                    : "bg-red-400"
              }`}
            />
            <span>
              {isConnecting
                ? "Connecting..."
                : isOnline
                  ? "Backend Online"
                  : isError
                    ? "Backend Offline"
                    : "Backend Degraded"}
            </span>
            {isOnline && latencyMs !== null && (
              <span className="text-emerald-400/80 font-mono text-[11px]">{latencyMs} ms</span>
            )}
            {lastCheck && (
              <span className="text-slate-400 hidden sm:inline text-[11px]">· {lastCheck}</span>
            )}
          </div>

          {/* Right Controls: Guided Tour + Dev Mode Toggle */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-sky-400" />
              Guided Tour
            </button>

            <button
              type="button"
              onClick={() => setDevMode(!devMode)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                devMode
                  ? "border-sky-500/60 bg-sky-600/25 text-sky-200"
                  : "border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700"
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              Dev Mode: {devMode ? "ON" : "OFF"}
            </button>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-hidden p-5 lg:p-6 flex flex-col">
          <Outlet />
        </main>
      </div>

      <GuidedTour />
    </div>
  );
}
