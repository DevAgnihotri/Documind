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
        subtitle="Inspect the real LangGraph workflow execution node-by-node with inputs, outputs, timings, and JSON payloads."
        whatDoesThisDo="Whenever you ask a question in AI Workspace, DocuMind records each step of the 7-node LangGraph workflow. Click any node here to see what entered it, what it did, and what it produced."
        whyUseful="Helps engineers debug retrieval quality, permission filtering, context budgets, and LLM latency using real execution data."
      />

      {!activeExec ? (
        <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-900/40 p-10 text-center">
          <Workflow className="w-10 h-10 text-slate-600 mb-3" />
          <h3 className="text-base font-medium text-white">No executions recorded in this session</h3>
          <p className="text-sm text-slate-400 mt-1 max-w-md">
            Ask a question in <strong className="text-slate-200">AI Workspace</strong> and click{" "}
            <strong className="text-sky-300">Inspect Execution</strong> to inspect its full LangGraph trace here.
          </p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden">
          {/* Left: Execution History */}
          <aside className="lg:col-span-3 flex flex-col min-h-0 rounded-xl border border-slate-800 bg-slate-900/50 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 shrink-0">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Session Executions ({executions.length})
              </h3>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-800/70">
              {executions.map((ex) => {
                const isSelected = (ex.execution_id ?? "") === (selectedExecutionId ?? activeExec.execution_id);
                return (
                  <button
                    key={ex.execution_id}
                    type="button"
                    onClick={() => {
                      setSelectedExecutionId(ex.execution_id ?? null);
                      setSelectedNodeIdx(0);
                    }}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                      isSelected ? "bg-blue-600/15 border-l-2 border-sky-400" : "hover:bg-slate-800/50"
                    }`}
                  >
                    <p className="text-xs font-medium text-white line-clamp-2">
                      {ex.query || "Untitled query"}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5">
                      <span>{ex.provider}</span>
                      <span>{ex.latency_ms} ms</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Middle: Node Timeline */}
          <section className="lg:col-span-4 flex flex-col min-h-0 rounded-xl border border-slate-800 bg-slate-900/50 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 shrink-0">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                LangGraph Execution Timeline
              </h3>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {trace.map((node, idx) => {
                const selected = idx === selectedNodeIdx;
                const ok = node.status === "ok";
                return (
                  <button
                    key={`${node.node}-${idx}`}
                    type="button"
                    onClick={() => setSelectedNodeIdx(idx)}
                    className={`w-full text-left rounded-lg border p-3 transition-all cursor-pointer ${
                      selected
                        ? "border-sky-500/60 bg-sky-500/10"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-sky-300">
                        {ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        {idx + 1}. {node.node}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="w-3 h-3" />
                        {node.duration_ms} ms
                      </span>
                    </div>
                    {node.purpose && (
                      <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">{node.purpose}</p>
                    )}
                    <div className="flex items-center justify-between mt-2 text-[11px]">
                      <span className={ok ? "text-emerald-400" : "text-amber-300"}>
                        status: {node.status}
                      </span>
                      <span className="text-slate-400">count: {node.count}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right: Node Detail & JSON Viewer */}
          <section className="lg:col-span-5 flex flex-col min-h-0 rounded-xl border border-slate-800 bg-slate-900/50 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 shrink-0">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Node Inspection
              </h3>
            </div>
            {activeNode && (
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                <div>
                  <h4 className="text-base font-mono font-semibold text-white">{activeNode.node}</h4>
                  <p className="text-xs text-slate-300 mt-1">
                    {activeNode.purpose || "Executed LangGraph workflow node."}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
                    <p className="text-slate-400">Status</p>
                    <p className="text-white font-medium mt-0.5">{activeNode.status}</p>
                  </div>
                  <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
                    <p className="text-slate-400">Duration</p>
                    <p className="text-white font-medium mt-0.5">{activeNode.duration_ms} ms</p>
                  </div>
                  <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
                    <p className="text-slate-400">Items</p>
                    <p className="text-white font-medium mt-0.5">{activeNode.count}</p>
                  </div>
                </div>

                <DevPanel
                  title="Node Input (Sanitized)"
                  data={activeNode.input ?? {}}
                  forceShow
                />
                <DevPanel
                  title="Node Output (Sanitized)"
                  data={activeNode.output ?? {}}
                  forceShow
                />
                {activeNode.warnings && activeNode.warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-3 text-xs text-amber-200">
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
