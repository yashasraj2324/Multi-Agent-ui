"use client";

import React, { useState } from "react";
import type { DemoQuotaStatus } from "@/lib/types";

interface AccessCodePanelProps {
  isLimitReached: boolean;
  quota: DemoQuotaStatus;
  onUnlocked: (nextQuota: DemoQuotaStatus) => void;
  onOpenSample: () => void;
  onClose?: () => void;
}

export function AccessCodePanel({
  isLimitReached,
  quota,
  onUnlocked,
  onOpenSample,
  onClose,
}: AccessCodePanelProps) {
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            "That access code was not recognized. Check the code and try again."
        );
        return;
      }
      onUnlocked(data.quota);
      setCode("");
    } catch {
      setErrorMsg("Could not verify the access code. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Demo access"
      className="rounded-[10px] border border-[#DCDFE8] bg-[#FFFFFF] p-5 md:p-6 shadow-[0_2px_12px_rgba(22,26,35,0.06)]"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-semibold leading-[28px] tracking-[-0.015em] text-[#161A23]">
            {isLimitReached ? "Live run limit reached" : "Enter an access code"}
          </h2>
          <p className="mt-1.5 max-w-[60ch] text-[14px] leading-[22px] text-[#5A6173]">
            {isLimitReached
              ? quota.canUnlock
                ? `You have used all ${quota.limit} live ${quota.limit === 1 ? "run" : "runs"} for this browser. If you were given an access code, enter it for more runs, or open the finished sample.`
                : `You have used all ${quota.limit} live ${quota.limit === 1 ? "run" : "runs"} for this browser. Open the finished sample to see a complete report.`
              : `Visitors get ${quota.limit} live ${quota.limit === 1 ? "run" : "runs"} (${quota.remaining} remaining). An access code, if you were given one, adds more.`}
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="text-[13px] font-medium text-[#5A6173] transition-colors duration-[120ms] hover:text-[#161A23] whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        ) : null}
      </div>

      {!quota.canUnlock ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={onOpenSample}
            className="inline-flex h-10 items-center justify-center rounded-[6px] bg-[#3347D6] px-4 text-[14px] font-semibold text-[#FFFFFF] transition-colors duration-[120ms] hover:bg-[#2738B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap"
          >
            Open a finished sample
          </button>
        </div>
      ) : (
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label htmlFor="demo-access-code" className="sr-only">
          Access code
        </label>
        <input
          id="demo-access-code"
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Enter access code"
          autoComplete="off"
          className="h-10 flex-1 rounded-[6px] border border-[#DCDFE8] bg-[#FFFFFF] px-3 text-[14px] text-[#161A23] placeholder:text-[#5A6173]/70 transition-colors duration-[120ms] focus:border-[#3347D6] focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            disabled={submitting || !code.trim()}
            className="inline-flex h-10 items-center justify-center rounded-[6px] bg-[#3347D6] px-4 text-[14px] font-semibold text-[#FFFFFF] transition-colors duration-[120ms] hover:bg-[#2738B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {submitting ? "Checking..." : "Unlock demo"}
          </button>
          <button
            type="button"
            onClick={onOpenSample}
            className="inline-flex h-10 items-center justify-center rounded-[6px] border border-[#DCDFE8] bg-[#FFFFFF] px-4 text-[14px] font-medium text-[#161A23] transition-colors duration-[120ms] hover:bg-[#ECEEF4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap shrink-0"
          >
            Open a finished sample
          </button>
        </div>
      </form>
      )}

      {errorMsg ? (
        <p role="alert" className="mt-2.5 text-[13px] font-medium text-[#B42318]">
          {errorMsg}
        </p>
      ) : null}

</section>
  );
}
