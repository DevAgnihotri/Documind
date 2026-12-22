import { useState } from "react";
import { ChevronDown, ChevronUp, Info } from "lucide-react";

interface PageIntroProps {
  title: string;
  subtitle: string;
  whatDoesThisDo: string;
  whyUseful?: string;
}

export function PageIntro({ title, subtitle, whatDoesThisDo, whyUseful }: PageIntroProps) {
  const [open, setOpen] = useState(false);

  return (
    <header className="shrink-0 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">{title}</h2>
          <p className="text-sm text-slate-400 mt-1 leading-relaxed">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-sky-300 transition-colors cursor-pointer shrink-0"
        >
          <Info className="w-3.5 h-3.5" />
          What does this do?
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>
      {open && (
        <div className="rounded-lg border border-sky-900/50 bg-sky-950/25 px-4 py-3 text-sm text-slate-200 space-y-1">
          <p className="leading-relaxed">{whatDoesThisDo}</p>
          {whyUseful && <p className="text-xs text-sky-300/90">Why it matters: {whyUseful}</p>}
        </div>
      )}
    </header>
  );
}
