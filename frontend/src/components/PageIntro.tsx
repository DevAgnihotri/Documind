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
    <header className="shrink-0 space-y-2.5 dm-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#172B4D]">{title}</h2>
          <p className="text-sm lg:text-[15px] text-[#526581] mt-1 leading-relaxed">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white hover:bg-[#EAF4FF] px-3.5 py-2 text-xs font-semibold text-[#0176D3] shadow-xs transition-all cursor-pointer shrink-0"
        >
          <Info className="w-4 h-4" />
          What does this do?
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>
      {open && (
        <div className="rounded-xl border border-blue-200 bg-[#EAF4FF]/85 px-4 py-3.5 text-sm text-[#172B4D] space-y-1 shadow-xs dm-fade-up">
          <p className="leading-relaxed">{whatDoesThisDo}</p>
          {whyUseful && (
            <p className="text-xs font-medium text-[#0B5CAB]">Why it matters: {whyUseful}</p>
          )}
        </div>
      )}
    </header>
  );
}
