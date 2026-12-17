"use client";

import { Check, X } from "lucide-react";
import type { AgentStageState } from "@/lib/types";

interface AgentRelayProps {
  stages: AgentStageState[];
}

function formatDuration(ms?: number): string {
  if (typeof ms !== "number") return "";
  return `${(ms / 1000).toFixed(1)}s`;
}

export function AgentRelay({ stages }: AgentRelayProps) {
  return (
    <section aria-label="Agent pipeline progress" className="py-5">
      {/* Desktop horizontal 5-stage relay */}
      <div className="hidden md:grid md:grid-cols-5 md:gap-0">
        {stages.map((stage, idx) => {
          const isLast = idx === stages.length - 1;
          const prevCompleted = idx > 0 && stages[idx - 1]?.status === "completed";
          const lineCompleted = stage.status === "completed";

          return (
            <div key={stage.id} className="relative flex flex-col pr-4">
              <div className="flex items-center">
                {/* Left connector half (for non-first items) */}
                {idx > 0 ? (
                  <div
                    className={`h-[1px] w-3 shrink-0 transition-colors duration-[120ms] ${
                      prevCompleted ? "bg-[#17785C]" : "bg-[#DCDFE8]"
                    }`}
                    aria-hidden="true"
                  />
                ) : null}

                {/* Circular stage node */}
                <div className="relative flex h-7 w-7 shrink-0 items-center justify-center">
                  {stage.status === "active" ? (
                    <span
                      className="animate-relay-pulse absolute inset-0 rounded-full border border-[#3347D6]"
                      aria-hidden="true"
                    />
                  ) : null}
                  <div
                    className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums transition-colors duration-[120ms] ${
                      stage.status === "completed"
                        ? "bg-[#17785C] text-[#FFFFFF]"
                        : stage.status === "active"
                          ? "bg-[#3347D6] text-[#FFFFFF]"
                          : stage.status === "failed"
                            ? "bg-[#B42318] text-[#FFFFFF]"
                            : "border border-[#DCDFE8] bg-[#FFFFFF] text-[#5A6173]"
                    }`}
                  >
                    {stage.status === "completed" ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                    ) : stage.status === "failed" ? (
                      <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </div>
                </div>

                {/* Right connector line */}
                {!isLast ? (
                  <div
                    className={`h-[1px] flex-1 transition-colors duration-[120ms] ${
                      lineCompleted ? "bg-[#17785C]" : "bg-[#DCDFE8]"
                    }`}
                    aria-hidden="true"
                  />
                ) : null}
              </div>

              <div className="mt-2.5 pr-1">
                <div className="flex items-baseline gap-2">
                  <span
                    className={`text-[14px] font-semibold leading-[20px] ${
                      stage.status === "pending" ? "text-[#5A6173]" : "text-[#161A23]"
                    }`}
                  >
                    {stage.label}
                  </span>
                  {stage.durationMs !== undefined ? (
                    <span className="text-[12px] font-medium text-[#5A6173] tabular-nums">
                      {formatDuration(stage.durationMs)}
                    </span>
                  ) : stage.status === "active" ? (
                    <span className="text-[12px] font-medium text-[#3347D6]">
                      Running
                    </span>
                  ) : stage.status === "failed" ? (
                    <span className="text-[12px] font-medium text-[#B42318]">
                      Failed
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-[12px] leading-[17px] text-[#5A6173]">
                  {stage.summary || stage.role}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile vertical 5-stage relay with 1px connector line */}
      <div className="flex flex-col md:hidden">
        {stages.map((stage, idx) => {
          const isLast = idx === stages.length - 1;
          const lineCompleted = stage.status === "completed";

          return (
            <div key={stage.id} className="relative flex items-start gap-3.5 pb-4 last:pb-0">
              <div className="flex flex-col items-center self-stretch">
                <div className="relative flex h-7 w-7 shrink-0 items-center justify-center">
                  {stage.status === "active" ? (
                    <span
                      className="animate-relay-pulse absolute inset-0 rounded-full border border-[#3347D6]"
                      aria-hidden="true"
                    />
                  ) : null}
                  <div
                    className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums ${
                      stage.status === "completed"
                        ? "bg-[#17785C] text-[#FFFFFF]"
                        : stage.status === "active"
                          ? "bg-[#3347D6] text-[#FFFFFF]"
                          : stage.status === "failed"
                            ? "bg-[#B42318] text-[#FFFFFF]"
                            : "border border-[#DCDFE8] bg-[#FFFFFF] text-[#5A6173]"
                    }`}
                  >
                    {stage.status === "completed" ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                    ) : stage.status === "failed" ? (
                      <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </div>
                </div>
                {!isLast ? (
                  <div
                    className={`mt-1 w-[1px] flex-1 ${
                      lineCompleted ? "bg-[#17785C]" : "bg-[#DCDFE8]"
                    }`}
                    aria-hidden="true"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`text-[14px] font-semibold leading-[20px] ${
                      stage.status === "pending" ? "text-[#5A6173]" : "text-[#161A23]"
                    }`}
                  >
                    {stage.label}
                  </span>
                  <span
                    className={`text-[12px] font-medium tabular-nums ${
                      stage.status === "active"
                        ? "text-[#3347D6]"
                        : stage.status === "failed"
                          ? "text-[#B42318]"
                          : "text-[#5A6173]"
                    }`}
                  >
                    {stage.durationMs !== undefined
                      ? formatDuration(stage.durationMs)
                      : stage.status === "active"
                        ? "Running"
                        : stage.status === "failed"
                          ? "Failed"
                          : "Waiting"}
                  </span>
                </div>
                <p className="mt-0.5 text-[13px] leading-[18px] text-[#5A6173]">
                  {stage.summary || stage.role}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
