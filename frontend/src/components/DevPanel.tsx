import { useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";
import { useAuth } from "../lib/auth";

interface DevPanelProps {
  title: string;
  endpoint?: string;
  data: unknown;
  forceShow?: boolean;
}

export function DevPanel({ title, endpoint, data, forceShow = false }: DevPanelProps) {
  const { devMode } = useAuth();
  const [copied, setCopied] = useState(false);

  if (!devMode && !forceShow) return null;

  const formatted = JSON.stringify(data, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="rounded-xl border border-blue-200 bg-white overflow-hidden shadow-xs">
      <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-[#EAF4FF] to-[#F3EEFF] border-b border-blue-100">
        <div className="flex items-center gap-2 text-xs">
          <Terminal className="w-4 h-4 text-[#0176D3]" />
          <span className="font-semibold text-[#172B4D]">{title}</span>
          {endpoint && (
            <code className="text-[11px] font-mono bg-white/80 text-[#0B5CAB] px-1.5 py-0.5 rounded border border-blue-100">
              {endpoint}
            </code>
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium bg-white hover:bg-blue-50 text-[#172B4D] border border-slate-200 cursor-pointer transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied" : "Copy JSON"}
        </button>
      </div>
      <pre className="p-4 text-xs bg-[#0F172A] text-slate-100 overflow-x-auto max-h-72 overflow-y-auto font-mono leading-relaxed">
        {formatted}
      </pre>
    </div>
  );
}
