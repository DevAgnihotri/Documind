import { useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Workflow } from "lucide-react";
import { useAuth } from "../lib/auth";
import { DevPanel } from "../components/DevPanel";
import { PageIntro } from "../components/PageIntro";

export function DevOpsPage() {
  const { executions, lastAsk, selectedExecutionId, setSelectedExecutionId } = useAuth();
  const [selectedNodeIdx, setSelectedNodeIdx] = useState<number>(0);

  const activeExec = lastAsk;
  const trace = activeExec?.node_trace ?? [];
  const activeNode = trace[selectedNodeIdx] ?? trace[0] ?? null;

  return (
    <div className="flex flex-col h-full min-h-0 max-w-7xl w-full mx-auto gap-4">
      <PageIntro
        title="Dev Operations Centre"
        subtitle="Inspect real LangGraph workflow executions node-by-node with sanitized inputs, outputs, timings, and JSON."
        whatDoesThisDo="Whenever you ask a question in AI Workspace, DocuMind records each step of the 7-node LangGraph workflow. Click any node to see what entered it, what it did, and what it produced."
        whyUseful="Helps engineers debug retrieval quality, RBAC filters, context budgets, and LLM latency using real execution data."
      />

      {!activeExec ? (
        <div className="flex-1 flex flex-col items-center justify-center dm-card rounded-2xl p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF4FF] flex items-center justify-center mb-4">
            <Workflow className="w-7 h-7 text-[#0176D3]" />
          </div>
          <h3 className="text-lg font-bold text-[#172B4D]">No executions recorded in this session</h3>
          <p className="text-sm text-[#526581] mt-1 max-w-md">
            Ask a question in <strong className="text-[#172B4D]">AI Workspace</strong> and click{" "}
            <strong className="text-[#0176D3]">Inspect Execution</strong> to view its full LangGraph trace.
          </p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden">
          {/* Left: Execution History */}
          <aside className="lg:col-span-3 flex flex-col min-h-0 dm-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-[#F8FAFF] shrink-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#526581]">
                Executions ({executions.length})
              </h3>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
              {executions.map((ex) => {
                const isSelected =
                  (ex.execution_id ?? "") === (selectedExecutionId ?? activeExec.execution_id);
                return (
                  <button
                    key={ex.execution_id}
                    type="button"
                    onClick={() => {
                      setSelectedExecutionId(ex.execution_id ?? null);
                      setSelectedNodeIdx(0);
                    }}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#EAF4FF] border-l-4 border-[#0176D3]"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <p className="text-sm font-medium text-[#172B4D] line-clamp-2">
                      {ex.query || "Untitled query"}
                    </p>
                    <div className="flex items-center justify-between text-xs text-[#526581] mt-1.5">
                      <span className="font-medium text-[#0B5CAB]">{ex.provider}</span>
                      <span>{ex.latency_ms} ms</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Middle: Node Timeline */}
          <section className="lg:col-span-4 flex flex-col min-h-0 dm-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-[#F8FAFF] shrink-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#526581]">
                LangGraph Execution Timeline
              </h3>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5">
              {trace.map((node, idx) => {
                const selected = idx === selectedNodeIdx;
                const ok = node.status === "ok";
                return (
                  <button
                    key={`${node.node}-${idx}`}
                    type="button"
                    onClick={() => setSelectedNodeIdx(idx)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                      selected
                        ? "border-[#0176D3] bg-[#EAF4FF] shadow-sm"
                        : "border-slate-200 bg-white hover:border-blue-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#0B5CAB]">
                        {ok ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                        )}
                        {idx + 1}. {node.node}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-[#526581]">
                        <Clock className="w-3.5 h-3.5" />
                        {node.duration_ms} ms
                      </span>
                    </div>
                    {node.purpose && (
                      <p className="text-xs text-[#526581] mt-1.5 line-clamp-2 leading-relaxed">
                        {node.purpose}
                      </p>
                    )}
                    <div className="flex items-center justify-between mt-2 text-[11px] font-medium">
                      <span className={ok ? "text-emerald-600" : "text-amber-600"}>
                        status: {node.status}
                      </span>
                      <span className="text-[#526581]">items: {node.count}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right: Node Detail & JSON Viewer */}
          <section className="lg:col-span-5 flex flex-col min-h-0 dm-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-[#F8FAFF] shrink-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#526581]">
                Node Inspection
              </h3>
            </div>
            {activeNode && (
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                <div>
                  <h4 className="text-lg font-mono font-bold text-[#172B4D]">{activeNode.node}</h4>
                  <p className="text-sm text-[#526581] mt-1">
                    {activeNode.purpose || "Executed LangGraph workflow node."}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl bg-[#EAF4FF] border border-blue-100 p-3">
                    <p className="text-[#526581]">Status</p>
                    <p className="text-[#0B5CAB] font-bold mt-0.5">{activeNode.status}</p>
                  </div>
                  <div className="rounded-xl bg-[#F3EEFF] border border-violet-100 p-3">
                    <p className="text-[#526581]">Duration</p>
                    <p className="text-[#6D28D9] font-bold mt-0.5">{activeNode.duration_ms} ms</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3">
                    <p className="text-[#526581]">Items</p>
                    <p className="text-emerald-700 font-bold mt-0.5">{activeNode.count}</p>
                  </div>
                </div>

                <DevPanel title="Node Input (Sanitized)" data={activeNode.input ?? {}} forceShow />
                <DevPanel title="Node Output (Sanitized)" data={activeNode.output ?? {}} forceShow />
                {activeNode.warnings && activeNode.warnings.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    Warnings: {activeNode.warnings.join(" | ")}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
