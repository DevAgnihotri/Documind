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
    <div className="rounded-lg border border-blue-800/60 bg-slate-950 overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 bg-blue-950/40 border-b border-blue-900/50">
        <div className="flex items-center gap-2 text-xs">
          <Terminal className="w-3.5 h-3.5 text-sky-400" />
          <span className="font-semibold text-sky-200">{title}</span>
          {endpoint && <code className="text-[11px] text-slate-400">{endpoint}</code>}
        </div>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copied ? "Copied" : "Copy JSON"}
        </button>
      </div>
      <pre className="p-3.5 text-xs text-slate-200 overflow-x-auto max-h-72 overflow-y-auto font-mono leading-relaxed">
        {formatted}
      </pre>
    </div>
  );
}
