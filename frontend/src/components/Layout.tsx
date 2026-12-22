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
  { to: "/", label: "AI Workspace", icon: MessageSquare, tour: "nav-workspace" },
  { to: "/documents", label: "Document Library", icon: FileText, tour: "nav-documents" },
  { to: "/ingestion", label: "Ingestion Monitor", icon: Database, tour: "nav-ingestion" },
  { to: "/inspector", label: "Pipeline Inspector", icon: GitBranch, tour: "nav-inspector" },
  { to: "/dev-ops", label: "Dev Ops Centre", icon: Workflow, tour: "nav-devops" },
  { to: "/access", label: "Access Management", icon: ShieldCheck, tour: "nav-access" },
  { to: "/evaluation", label: "Evaluation Centre", icon: BarChart3, tour: "nav-evaluation" },
  { to: "/monitoring", label: "Monitoring", icon: Activity, tour: "nav-monitoring" },
  { to: "/settings", label: "System Settings", icon: Settings, tour: "nav-settings" },
  { to: "/about", label: "About Project", icon: BookOpen, tour: "nav-about" },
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
    <div className="h-screen w-screen overflow-hidden dm-ambient-bg text-[#172B4D] flex">
      {/* Bright White Enterprise Sidebar */}
      <aside className="w-68 shrink-0 border-r border-slate-200/80 bg-white/90 backdrop-blur-md flex flex-col justify-between overflow-hidden shadow-xs">
        <div className="p-5 flex-1 min-h-0 flex flex-col">
          <div className="flex items-center gap-3 mb-6 shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0176D3] via-[#2563EB] to-[#8B5CF6] flex items-center justify-center shadow-md shadow-blue-500/20">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#172B4D] leading-none">
                DocuMind
              </h1>
              <p className="text-xs font-medium text-[#526581] mt-1">Nexora Technologies</p>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto flex flex-col gap-1 pr-1">
            {navItems.map(({ to, label, icon: Icon, tour }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                data-tour={tour}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all ${
                    isActive
                      ? "bg-gradient-to-r from-[#0176D3] to-[#2563EB] text-white font-semibold shadow-sm shadow-blue-500/25"
                      : "text-[#526581] hover:text-[#172B4D] hover:bg-[#EAF4FF] font-medium"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200/80 bg-[#F8FAFC] shrink-0">
          {user && (
            <div className="mb-3 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#06B6D4] to-[#0176D3] text-white text-xs font-bold flex items-center justify-center uppercase">
                {user.username.slice(0, 2)}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#172B4D] truncate">{user.username}</p>
                <p className="text-xs text-[#526581] truncate capitalize">
                  {user.role} · {user.department}
                </p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#172B4D] bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 border border-slate-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Column: Translucent White Header + Internal Scrollable Content */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <header className="h-16 shrink-0 border-b border-slate-200/80 bg-white/80 backdrop-blur-md px-6 flex items-center justify-between gap-4">
          <div
            data-tour="header-health"
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-2xs ${
              isConnecting
                ? "border-slate-200 bg-white text-[#526581]"
                : isOnline
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-red-700"
            }`}
            title={
              isOnline
                ? `SQLite: ${health.data?.components.sqlite.status} | Qdrant: ${health.data?.components.qdrant.status}`
                : "Backend unreachable"
            }
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isConnecting
                  ? "bg-slate-400 animate-pulse"
                  : isOnline
                    ? "bg-emerald-500"
                    : "bg-red-500"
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
              <span className="text-emerald-600 font-mono text-[11px]">{latencyMs} ms</span>
            )}
            {lastCheck && (
              <span className="text-[#526581] hidden sm:inline font-normal text-[11px]">
                · {lastCheck}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-[#EAF4FF] hover:bg-blue-100 px-3.5 py-1.5 text-xs font-semibold text-[#0176D3] transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              Guided Tour
            </button>

            <button
              type="button"
              data-tour="header-devmode"
              onClick={() => setDevMode(!devMode)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                devMode
                  ? "border-transparent bg-gradient-to-r from-[#8B5CF6] to-[#0176D3] text-white shadow-sm"
                  : "border-slate-200 bg-white text-[#526581] hover:text-[#172B4D] hover:bg-slate-50"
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
