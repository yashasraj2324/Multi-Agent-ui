"use client";

import { AlertCircle, Info } from "lucide-react";

interface AlertBannerProps {
  variant: "error" | "info";
  title: string;
  description: string;
  countedNote?: string;
  nextStep?: string;
  onRetry?: () => void;
  onOpenSample?: () => void;
}

export function AlertBanner({
  variant,
  title,
  description,
  countedNote,
  nextStep,
  onRetry,
  onOpenSample,
}: AlertBannerProps) {
  const isError = variant === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`rounded-[8px] border p-4 ${
        isError
          ? "border-[#B42318]/25 bg-[#FCECEB] text-[#161A23]"
          : "border-[#DCDFE8] bg-[#FFFFFF] text-[#161A23]"
      }`}
    >
      <div className="flex items-start gap-3">
        {isError ? (
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B42318]"
            aria-hidden="true"
          />
        ) : (
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[#3347D6]"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0 flex-1">
          <p
            className={`text-[14px] font-semibold leading-[20px] ${
              isError ? "text-[#B42318]" : "text-[#161A23]"
            }`}
          >
            {title}
          </p>
          <p className="mt-1 text-[14px] leading-[22px] text-[#161A23]">
            {description}
            {countedNote ? ` ${countedNote}` : ""}
          </p>
          {nextStep ? (
            <p className="mt-1 text-[13px] leading-[20px] text-[#5A6173]">
              Next step: {nextStep}
            </p>
          ) : null}

          {onRetry || onOpenSample ? (
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex min-h-[36px] items-center justify-center rounded-[6px] bg-[#3347D6] px-3.5 py-1.5 text-[13px] font-semibold text-[#FFFFFF] transition-colors duration-[120ms] hover:bg-[#2738B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap shrink-0"
                >
                  Retry question
                </button>
              ) : null}
              {onOpenSample ? (
                <button
                  type="button"
                  onClick={onOpenSample}
                  className="inline-flex min-h-[36px] items-center justify-center rounded-[6px] border border-[#DCDFE8] bg-[#FFFFFF] px-3.5 py-1.5 text-[13px] font-medium text-[#161A23] transition-colors duration-[120ms] hover:bg-[#ECEEF4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap shrink-0"
                >
                  Open a finished sample
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
