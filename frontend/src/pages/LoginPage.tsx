import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Cpu, Lock, Sparkles, User } from "lucide-react";
import { useAuth } from "../lib/auth";

const DEMO_ACCOUNTS = [
  { username: "fin_mgr", password: "FinanceMgr123!", label: "Finance Manager" },
  { username: "fin_emp", password: "Finance123!", label: "Finance Employee" },
  { username: "eng_emp", password: "Eng123!", label: "Engineering Employee" },
  { username: "hr_emp", password: "Hr123!", label: "HR Employee" },
  { username: "admin", password: "Admin123!", label: "Administrator" },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("fin_mgr");
  const [password, setPassword] = useState("FinanceMgr123!");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username, password);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen dm-ambient-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white/95 border border-slate-200/90 p-8 shadow-xl shadow-blue-900/10 dm-fade-up">
        <div className="flex items-center gap-3.5 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0176D3] via-[#2563EB] to-[#8B5CF6] flex items-center justify-center shadow-md shadow-blue-500/25">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#172B4D]">DocuMind</h1>
            <p className="text-xs font-medium text-[#526581]">Nexora Technologies Pvt. Ltd.</p>
          </div>
        </div>

        <p className="text-sm text-[#526581] mb-6 leading-relaxed">
          Sign in to access secure, department-authorized enterprise knowledge intelligence.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Username</label>
            <div className="relative">
              <User className="w-4 h-4 text-[#8293AA] absolute left-3.5 top-3" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#172B4D] focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#0176D3]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8293AA] absolute left-3.5 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#172B4D] focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#0176D3]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-[#0176D3] to-[#2563EB] hover:from-[#0B5CAB] hover:to-[#1D4ED8] disabled:opacity-50 py-3 text-sm font-semibold text-white shadow-md shadow-blue-500/25 transition-all cursor-pointer"
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#526581] mb-2.5">
            <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
            Synthetic Demo Accounts
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                type="button"
                onClick={() => {
                  setUsername(acc.username);
                  setPassword(acc.password);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#EAF4FF] hover:bg-blue-100 text-[#0B5CAB] transition-colors cursor-pointer"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
