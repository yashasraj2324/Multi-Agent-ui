"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, FileText } from "lucide-react";
import { AccessCodePanel } from "@/components/AccessCodePanel";
import { AgentRelay } from "@/components/AgentRelay";
import { AlertBanner } from "@/components/AlertBanner";
import { ReportBody } from "@/components/ReportBody";
import { EXAMPLE_TOPICS, FINISHED_SAMPLES } from "@/lib/samples";
import type {
  ActivityEntry,
  AgentStageId,
  AgentStageState,
  DemoQuotaStatus,
  ResearchReport,
  ResearchSource,
  ResearchStreamEvent,
} from "@/lib/types";

interface ResearchWorkspaceProps {
  initialQuota: DemoQuotaStatus;
}

type ActiveTab = "report" | "log" | "sources";

function createInitialStages(): AgentStageState[] {
  return [
    {
      id: "planner",
      label: "Planner",
      role: "Decomposes query and sets search axes",
      status: "pending",
    },
    {
      id: "searcher",
      label: "Searcher",
      role: "Runs grounded web retrieval",
      status: "pending",
    },
    {
      id: "analyst",
      label: "Analyst",
      role: "Extracts benchmarks and trade-offs",
      status: "pending",
    },
    {
      id: "verifier",
      label: "Verifier",
      role: "Audits claims against citations",
      status: "pending",
    },
    {
      id: "writer",
      label: "Writer",
      role: "Drafts cited editorial brief",
      status: "pending",
    },
  ];
}

const PIPELINE_SPECS = [
  {
    name: "Planner",
    description:
      "Breaks the prompt into 3 targeted search queries and 3 to 4 technical evaluation axes using structured JSON output.",
  },
  {
    name: "Searcher",
    description:
      "Queries live web documentation and benchmarks via Google Search grounding, capturing verifiable URL citations.",
  },
  {
    name: "Analyst",
    description:
      "Cross-references collected evidence across each evaluation axis, running follow-up retrieval for quantitative bounds.",
  },
  {
    name: "Verifier",
    description:
      "Audits claims against the numbered source pool, notes caveats or missing data, and drafts the executive summary.",
  },
  {
    name: "Writer",
    description:
      "Streams the final editorial brief in Source Serif 4 prose with comparison tables and clickable inline citations.",
  },
];

function formatElapsed(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function ResearchWorkspace({ initialQuota }: ResearchWorkspaceProps) {
  const [quota, setQuota] = useState<DemoQuotaStatus>(initialQuota);
  const [questionInput, setQuestionInput] = useState("");
  const [showAccessPanel, setShowAccessPanel] = useState(false);

  // Active report / run state
  const [mode, setMode] = useState<"home" | "workspace">("home");
  const [isRunning, setIsRunning] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState("");
  const [reportTitle, setReportTitle] = useState("");
  const [executiveSummary, setExecutiveSummary] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState("");
  const [sources, setSources] = useState<ResearchSource[]>([]);
  const [stages, setStages] = useState<AgentStageState[]>(createInitialStages);
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isSampleView, setIsSampleView] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("report");
  const [highlightedSourceId, setHighlightedSourceId] = useState<number | null>(
    null
  );
  const [runError, setRunError] = useState<{
    title: string;
    message: string;
    counted: boolean;
    nextStep: string;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const runStartTimeRef = useRef<number>(0);

  // Live timer during active research runs
  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - runStartTimeRef.current);
    }, 100);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  // Refresh authoritative server quota on mount
  useEffect(() => {
    let active = true;
    fetch("/api/quota")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.quota) {
          setQuota(data.quota);
        }
      })
      .catch(() => {
        // Ignore silent fetch error
      });
    return () => {
      active = false;
    };
  }, []);

  const isLimitReached = !quota.unlocked && quota.remaining <= 0;

  function openSample(sample: ResearchReport) {
    abortControllerRef.current?.abort();
    setIsRunning(false);
    setRunError(null);
    setMode("workspace");
    setIsSampleView(true);
    setActiveQuestion(sample.question);
    setReportTitle(sample.title);
    setExecutiveSummary(sample.executiveSummary);
    setBodyMarkdown(sample.bodyMarkdown);
    setSources(sample.sources);
    setStages(sample.stages);
    setActivityLog(sample.activityLog);
    setElapsedMs(sample.totalDurationMs);
    setActiveTab("report");
    setHighlightedSourceId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetToHome(scrollTargetId?: string) {
    if (isRunning) {
      abortControllerRef.current?.abort();
      setIsRunning(false);
    }
    setMode("home");
    setRunError(null);
    setHighlightedSourceId(null);
    if (scrollTargetId) {
      window.setTimeout(() => {
        document
          .getElementById(scrollTargetId)
          ?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function stopActiveRun() {
    abortControllerRef.current?.abort();
    setIsRunning(false);
    setRunError({
      title: "Research run stopped",
      message: "You stopped the pipeline before the brief finished.",
      counted: false,
      nextStep: "Retry this question or return to ask a new question.",
    });
  }

  async function startResearch(overrideQuestion?: string) {
    const query = (overrideQuestion ?? questionInput).trim();
    if (query.length < 6) {
      setRunError({
        title: "Question is too short",
        message: "Enter at least 6 characters so the Planner can form search queries.",
        counted: false,
        nextStep: "Expand your question or select an example topic below.",
      });
      return;
    }

    if (isLimitReached) {
      setShowAccessPanel(true);
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    runStartTimeRef.current = Date.now();
    setMode("workspace");
    setIsRunning(true);
    setIsSampleView(false);
    setRunError(null);
    setActiveQuestion(query);
    setReportTitle("");
    setExecutiveSummary("");
    setBodyMarkdown("");
    setSources([]);
    setStages(createInitialStages());
    setActivityLog([]);
    setElapsedMs(0);
    setActiveTab("report");
    setHighlightedSourceId(null);

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: query }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (response.status === 429 && data.quota) {
          setQuota(data.quota);
          setIsRunning(false);
          setMode("home");
          setShowAccessPanel(true);
          return;
        }
        setIsRunning(false);
        setRunError({
          title: "Could not start research",
          message: data.message || data.error || "The server rejected the request.",
          counted: false,
          nextStep:
            data.nextStep || "Check your question or open a finished sample.",
        });
        return;
      }

      if (!response.body) {
        throw new Error("Response stream unavailable.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const line = chunk
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) continue;
          const rawJson = line.slice(6);
          let evt: ResearchStreamEvent;
          try {
            evt = JSON.parse(rawJson) as ResearchStreamEvent;
          } catch {
            continue;
          }

          if (evt.type === "quota") {
            setQuota(evt.quota);
          } else if (evt.type === "stage") {
            setStages((prev) =>
              prev.map((s) =>
                s.id === evt.stage
                  ? {
                      ...s,
                      status: evt.status,
                      durationMs: evt.durationMs ?? s.durationMs,
                      summary: evt.summary ?? s.summary,
                    }
                  : s
              )
            );
          } else if (evt.type === "log") {
            setActivityLog((prev) => [...prev, evt.entry]);
          } else if (evt.type === "sources") {
            setSources(evt.sources);
          } else if (evt.type === "report_meta") {
            setReportTitle(evt.title);
            setExecutiveSummary(evt.executiveSummary);
          } else if (evt.type === "report_delta") {
            setBodyMarkdown((prev) => prev + evt.text);
          } else if (evt.type === "complete") {
            setElapsedMs(evt.totalDurationMs);
            setQuota(evt.quota);
            setIsRunning(false);
          } else if (evt.type === "error") {
            setIsRunning(false);
            setRunError({
              title: evt.stage
                ? `Failed during ${evt.stage} stage`
                : "Research interrupted",
              message: evt.message,
              counted: evt.counted,
              nextStep: evt.nextStep,
            });
          }
        }
      }

      setIsRunning(false);
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      setIsRunning(false);
      setRunError({
        title: "Connection interrupted",
        message:
          err instanceof Error
            ? err.message
            : "The streaming connection closed unexpectedly.",
        counted: false,
        nextStep: "Retry your question or open a finished sample report.",
      });
    }
  }

  function handleExportMarkdown() {
    const title = reportTitle || activeQuestion;
    const lines: string[] = [
      `# ${title}`,
      "",
      `Question: ${activeQuestion}`,
      "",
      executiveSummary ? `> ${executiveSummary}` : "",
      "",
      bodyMarkdown,
    ];

    if (sources.length > 0) {
      lines.push("", "## Sources", "");
      for (const s of sources) {
        lines.push(`${s.id}. [${s.title}](${s.url})`);
      }
    }

    const blob = new Blob([lines.join("\n")], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 48);
    link.href = url;
    link.download = `${slug || "research-brief"}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleExportPdf() {
    if (activeTab !== "report") {
      setActiveTab("report");
      window.setTimeout(() => window.print(), 80);
    } else {
      window.print();
    }
  }

  function handleCitationClick(sourceId: number) {
    setActiveTab("sources");
    setHighlightedSourceId(sourceId);
  }

  const completedStagesCount = stages.filter(
    (s) => s.status === "completed"
  ).length;
  const hasReportContent = Boolean(reportTitle || bodyMarkdown);

  return (
    <div className="min-h-screen bg-[#F4F5F9] text-[#161A23]">
      {/* Top Bar: 3-zone contract */}
      <header className="no-print border-b border-[#DCDFE8] bg-[#F4F5F9]">
        <div className="flex max-w-[860px] items-center justify-between gap-8 px-5 py-4 md:px-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => resetToHome()}
            className="text-left text-[16px] font-semibold tracking-[-0.01em] text-[#161A23] transition-colors duration-[120ms] hover:text-[#3347D6] whitespace-nowrap shrink-0"
          >
            Multi-Agent Research
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden sm:flex items-center gap-6 text-[14px] font-medium text-[#5A6173]"
          >
            <button
              type="button"
              onClick={() => resetToHome("samples")}
              className="transition-colors duration-[120ms] hover:text-[#161A23] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Samples
            </button>
            <button
              type="button"
              onClick={() => resetToHome("pipeline")}
              className="transition-colors duration-[120ms] hover:text-[#161A23] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Pipeline
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("home");
                setShowAccessPanel((v) => !v);
              }}
              className="transition-colors duration-[120ms] hover:text-[#161A23] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Access
            </button>
          </nav>

          {/* Zone 3: 1 primary contextual action */}
          <div className="flex items-center shrink-0">
            {mode === "home" ? (
              <button
                type="button"
                onClick={() => openSample(FINISHED_SAMPLES[0])}
                className="inline-flex min-h-[38px] items-center justify-center rounded-[6px] border border-[#DCDFE8] bg-[#FFFFFF] px-3.5 py-1.5 text-[13px] font-medium text-[#161A23] transition-colors duration-[120ms] hover:bg-[#ECEEF4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap shrink-0"
              >
                Open a finished sample
              </button>
            ) : (
              <button
                type="button"
                onClick={() => resetToHome()}
                className="inline-flex min-h-[38px] items-center justify-center rounded-[6px] border border-[#DCDFE8] bg-[#FFFFFF] px-3.5 py-1.5 text-[13px] font-medium text-[#161A23] transition-colors duration-[120ms] hover:bg-[#ECEEF4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap shrink-0"
              >
                New question
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Left-Aligned 860px Container */}
      <main className="print-only-full max-w-[860px] px-5 py-10 md:px-8 md:py-12">
        {mode === "home" ? (
          <div>
            {/* Hero Title & Subtitle */}
            <section className="pb-8">
              <h1 className="max-w-[22ch] text-[28px] font-bold leading-[34px] tracking-[-0.025em] text-[#161A23] [text-wrap:balance] md:text-[40px] md:leading-[46px] md:tracking-[-0.03em]">
                Multi-agent technical research, traced step by step
              </h1>
              <p className="mt-3 max-w-[62ch] text-[16px] leading-[26px] text-[#5A6173]">
                Ask an engineering or architecture question. Five specialized
                agents plan queries, retrieve live web sources, audit claims,
                and write a cited brief.
              </p>
            </section>

            {/* Primary Question Box OR Limit Reached / Access Code Panel */}
            {showAccessPanel || isLimitReached ? (
              <div className="mb-8">
                <AccessCodePanel
                  isLimitReached={isLimitReached}
                  quota={quota}
                  onUnlocked={(nextQuota) => {
                    setQuota(nextQuota);
                    setShowAccessPanel(false);
                  }}
                  onOpenSample={() => openSample(FINISHED_SAMPLES[0])}
                  onClose={
                    !isLimitReached ? () => setShowAccessPanel(false) : undefined
                  }
                />
              </div>
            ) : (
              <section aria-label="Research question input">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    startResearch();
                  }}
                  className="rounded-[10px] border border-[#DCDFE8] bg-[#FFFFFF] p-4 shadow-[0_2px_12px_rgba(22,26,35,0.06)] md:p-5"
                >
                  <label htmlFor="research-question" className="sr-only">
                    Technical research question
                  </label>
                  <textarea
                    ref={textareaRef}
                    id="research-question"
                    rows={3}
                    value={questionInput}
                    onChange={(e) => {
                      setQuestionInput(e.target.value);
                      if (runError) setRunError(null);
                    }}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                        e.preventDefault();
                        startResearch();
                      }
                    }}
                    placeholder="Ask a technical question (e.g., Compare WebGPU compute shaders vs. WebAssembly SIMD)"
                    className="w-full resize-none bg-transparent text-[16px] leading-[24px] text-[#161A23] placeholder:text-[#5A6173]/70 focus:outline-none"
                  />

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCDFE8] pt-3">
                    <span className="text-[13px] text-[#5A6173] tabular-nums">
                      {quota.unlocked
                        ? "Unlimited runs unlocked"
                        : `${quota.remaining} of ${quota.limit} public runs remaining`}
                    </span>

                    <button
                      type="submit"
                      disabled={questionInput.trim().length === 0}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-[6px] bg-[#3347D6] px-4 py-2 text-[14px] font-semibold text-[#FFFFFF] transition-colors duration-[120ms] hover:bg-[#2738B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      Run research
                    </button>
                  </div>
                </form>

                {runError ? (
                  <div className="mt-4">
                    <AlertBanner
                      variant="error"
                      title={runError.title}
                      description={runError.message}
                      countedNote={
                        runError.counted
                          ? "This run was counted."
                          : "This run was not counted against your allowance."
                      }
                      nextStep={runError.nextStep}
                      onOpenSample={() => openSample(FINISHED_SAMPLES[0])}
                    />
                  </div>
                ) : null}

                {/* Example topic chips */}
                <div className="mt-5">
                  <p className="mb-2.5 text-[13px] font-medium text-[#5A6173]">
                    Example topics
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {EXAMPLE_TOPICS.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => {
                          setQuestionInput(topic);
                          setRunError(null);
                          textareaRef.current?.focus();
                        }}
                        className="rounded-full border border-[#DCDFE8] bg-[#FFFFFF] px-3.5 py-1.5 text-left text-[13px] font-medium text-[#161A23] transition-colors duration-[120ms] hover:border-[#3347D6]/40 hover:bg-[#ECEEF4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6]"
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Finished Samples Section */}
            <section
              id="samples"
              aria-labelledby="samples-heading"
              className="mt-12 border-t border-[#DCDFE8] pt-8"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                  id="samples-heading"
                  className="text-[20px] font-semibold leading-[28px] tracking-[-0.015em] text-[#161A23]"
                >
                  Finished samples
                </h2>
                <span className="text-[13px] text-[#5A6173]">
                  Does not count against public runs
                </span>
              </div>

              <div className="mt-4 divide-y divide-[#DCDFE8] border-y border-[#DCDFE8]">
                {FINISHED_SAMPLES.map((sample) => (
                  <div
                    key={sample.id}
                    className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[16px] font-semibold leading-[24px] tracking-[-0.01em] text-[#161A23]">
                        {sample.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 max-w-[65ch] text-[14px] leading-[22px] text-[#5A6173]">
                        {sample.executiveSummary}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-[#5A6173] tabular-nums">
                        <span>{formatElapsed(sample.totalDurationMs)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{sample.stages.length} agents</span>
                        <span aria-hidden="true">·</span>
                        <span>{sample.sources.length} sources</span>
                      </div>
                    </div>

                    <div className="shrink-0 sm:pt-0.5">
                      <button
                        type="button"
                        onClick={() => openSample(sample)}
                        className="inline-flex min-h-[38px] items-center justify-center rounded-[6px] border border-[#DCDFE8] bg-[#FFFFFF] px-3.5 py-1.5 text-[13px] font-medium text-[#161A23] transition-colors duration-[120ms] hover:bg-[#ECEEF4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap shrink-0"
                      >
                        Open a finished sample
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Pipeline Architecture Section */}
            <section
              id="pipeline"
              aria-labelledby="pipeline-heading"
              className="mt-12 border-t border-[#DCDFE8] pt-8"
            >
              <h2
                id="pipeline-heading"
                className="text-[20px] font-semibold leading-[28px] tracking-[-0.015em] text-[#161A23]"
              >
                How the five agents coordinate
              </h2>
              <p className="mt-1.5 max-w-[65ch] text-[14px] leading-[22px] text-[#5A6173]">
                Every live query passes sequentially through five specialized
                stages before any prose reaches the page.
              </p>

              <dl className="mt-5 divide-y divide-[#DCDFE8] border-y border-[#DCDFE8]">
                {PIPELINE_SPECS.map((spec, index) => (
                  <div
                    key={spec.name}
                    className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[160px_1fr] sm:gap-6"
                  >
                    <dt className="text-[14px] font-semibold text-[#161A23] tabular-nums">
                      {index + 1}. {spec.name}
                    </dt>
                    <dd className="text-[14px] leading-[22px] text-[#5A6173]">
                      {spec.description}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        ) : (
          /* Workspace / Live Run / Finished Report View */
          <div>
            {/* Question Header & Controls */}
            <section className="border-b border-[#DCDFE8] pb-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-[#5A6173]">
                    {isSampleView ? "Finished sample" : "Research query"}
                  </p>
                  <h1 className="mt-1 text-[20px] font-semibold leading-[28px] tracking-[-0.015em] text-[#161A23]">
                    {activeQuestion}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-[#5A6173] tabular-nums">
                    <span>
                      {isRunning
                        ? `Running · ${formatElapsed(elapsedMs)}`
                        : `Completed in ${formatElapsed(elapsedMs)}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {completedStagesCount} of {stages.length} agents
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{sources.length} sources</span>
                  </div>
                </div>

                {/* Action buttons: Stop OR Export Markdown / PDF */}
                <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
                  {isRunning ? (
                    <button
                      type="button"
                      onClick={stopActiveRun}
                      className="inline-flex min-h-[38px] items-center justify-center rounded-[6px] border border-[#DCDFE8] bg-[#FFFFFF] px-3.5 py-1.5 text-[13px] font-medium text-[#B42318] transition-colors duration-[120ms] hover:bg-[#FCECEB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap shrink-0"
                    >
                      Stop
                    </button>
                  ) : hasReportContent ? (
                    <>
                      <button
                        type="button"
                        onClick={handleExportMarkdown}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] border border-[#DCDFE8] bg-[#FFFFFF] px-3 py-1.5 text-[13px] font-medium text-[#161A23] transition-colors duration-[120ms] hover:bg-[#ECEEF4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5 text-[#5A6173]" aria-hidden="true" />
                        <span>Markdown</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportPdf}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] border border-[#DCDFE8] bg-[#FFFFFF] px-3 py-1.5 text-[13px] font-medium text-[#161A23] transition-colors duration-[120ms] hover:bg-[#ECEEF4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3347D6] whitespace-nowrap shrink-0"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#5A6173]" aria-hidden="true" />
                        <span>PDF</span>
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            </section>

            {/* 5-Stage Agent Relay */}
            <div className="no-print border-b border-[#DCDFE8]">
              <AgentRelay stages={stages} />
            </div>

            {/* Error or Stop Banner */}
            {runError ? (
              <div className="no-print mt-5">
                <AlertBanner
                  variant="error"
                  title={runError.title}
                  description={runError.message}
                  countedNote={
                    runError.counted
                      ? "This run was counted."
                      : "This run was not counted against your allowance."
                  }
                  nextStep={runError.nextStep}
                  onRetry={() => startResearch(activeQuestion)}
                  onOpenSample={() => openSample(FINISHED_SAMPLES[0])}
                />
              </div>
            ) : null}

            {/* Horizontal Tabs */}
            <div
              role="tablist"
              aria-label="Research output views"
              className="no-print mt-6 flex items-center gap-6 border-b border-[#DCDFE8]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "report"}
                onClick={() => setActiveTab("report")}
                className={`-mb-[1px] border-b-2 pb-3 text-[14px] transition-colors duration-[120ms] whitespace-nowrap shrink-0 ${
                  activeTab === "report"
                    ? "border-[#3347D6] font-semibold text-[#3347D6]"
                    : "border-transparent font-medium text-[#5A6173] hover:text-[#161A23]"
                }`}
              >
                Report
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "log"}
                onClick={() => setActiveTab("log")}
                className={`-mb-[1px] border-b-2 pb-3 text-[14px] tabular-nums transition-colors duration-[120ms] whitespace-nowrap shrink-0 ${
                  activeTab === "log"
                    ? "border-[#3347D6] font-semibold text-[#3347D6]"
                    : "border-transparent font-medium text-[#5A6173] hover:text-[#161A23]"
                }`}
              >
                Activity log ({activityLog.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "sources"}
                onClick={() => setActiveTab("sources")}
                className={`-mb-[1px] border-b-2 pb-3 text-[14px] tabular-nums transition-colors duration-[120ms] whitespace-nowrap shrink-0 ${
                  activeTab === "sources"
                    ? "border-[#3347D6] font-semibold text-[#3347D6]"
                    : "border-transparent font-medium text-[#5A6173] hover:text-[#161A23]"
                }`}
              >
                Sources ({sources.length})
              </button>
            </div>

            {/* Tab Panels */}
            <div className="pt-8">
              {activeTab === "report" ? (
                <article aria-label="Research brief">
                  {hasReportContent ? (
                    <>
                      <h2 className="font-serif text-[26px] font-semibold leading-[32px] tracking-[-0.015em] text-[#161A23] [text-wrap:balance] md:text-[34px] md:leading-[42px] md:tracking-[-0.02em]">
                        {reportTitle || activeQuestion}
                      </h2>

                      {executiveSummary ? (
                        <p className="mt-4 max-w-[68ch] border-b border-[#DCDFE8] pb-6 font-serif text-[18px] leading-[30px] text-[#161A23]">
                          {executiveSummary}
                        </p>
                      ) : null}

                      <div className="mt-6">
                        {bodyMarkdown ? (
                          <ReportBody
                            markdown={bodyMarkdown}
                            onCitationClick={handleCitationClick}
                          />
                        ) : isRunning ? (
                          <div className="space-y-3 py-2">
                            <p className="text-[14px] text-[#5A6173]">
                              Drafting structured brief from verified sources...
                            </p>
                            <div className="h-4 w-3/4 rounded-[4px] bg-[#ECEEF4]" />
                            <div className="h-4 w-full rounded-[4px] bg-[#ECEEF4]" />
                            <div className="h-4 w-5/6 rounded-[4px] bg-[#ECEEF4]" />
                          </div>
                        ) : null}
                      </div>

                      {/* Print-only bibliography */}
                      {sources.length > 0 ? (
                        <section className="mt-10 hidden border-t border-[#DCDFE8] pt-6 print:block">
                          <h3 className="font-sans text-[16px] font-semibold text-[#161A23]">
                            Sources
                          </h3>
                          <ol className="mt-3 space-y-2 text-[13px] text-[#161A23]">
                            {sources.map((s) => (
                              <li key={s.id}>
                                [{s.id}] {s.title} — {s.url}
                              </li>
                            ))}
                          </ol>
                        </section>
                      ) : null}
                    </>
                  ) : isRunning ? (
                    <div className="max-w-[68ch] space-y-4">
                      <p className="text-[14px] font-medium text-[#5A6173]">
                        Collecting and verifying sources across Planner, Searcher,
                        Analyst, and Verifier before drafting begins. Inspect live
                        progress in the Activity log tab.
                      </p>
                      <div className="space-y-3 pt-2">
                        <div className="h-7 w-2/3 rounded-[4px] bg-[#ECEEF4]" />
                        <div className="h-4 w-full rounded-[4px] bg-[#ECEEF4]" />
                        <div className="h-4 w-5/6 rounded-[4px] bg-[#ECEEF4]" />
                        <div className="h-4 w-4/5 rounded-[4px] bg-[#ECEEF4]" />
                      </div>
                    </div>
                  ) : (
                    <p className="text-[14px] text-[#5A6173]">
                      No report output was generated for this run.
                    </p>
                  )}
                </article>
              ) : null}

              {activeTab === "log" ? (
                <section aria-label="Agent activity log">
                  {activityLog.length === 0 ? (
                    <p className="text-[14px] text-[#5A6173]">
                      Waiting for the first agent event...
                    </p>
                  ) : (
                    <ol className="divide-y divide-[#DCDFE8] border-y border-[#DCDFE8]">
                      {activityLog.map((entry) => (
                        <li
                          key={entry.id}
                          className="grid grid-cols-1 gap-1.5 py-3 sm:grid-cols-[72px_100px_1fr] sm:gap-4"
                        >
                          <span className="text-[12px] font-medium text-[#5A6173] tabular-nums">
                            {formatElapsed(entry.timestampMs)}
                          </span>
                          <span
                            className={`text-[13px] font-semibold ${
                              entry.status === "error"
                                ? "text-[#B42318]"
                                : entry.status === "done"
                                  ? "text-[#17785C]"
                                  : "text-[#3347D6]"
                            }`}
                          >
                            {entry.agentName}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[14px] leading-[20px] text-[#161A23]">
                              {entry.message}
                            </p>
                            {entry.detail ? (
                              <p className="mt-0.5 text-[12px] leading-[18px] text-[#5A6173]">
                                {entry.detail}
                              </p>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              ) : null}

              {activeTab === "sources" ? (
                <section aria-label="Grounded web sources">
                  {sources.length === 0 ? (
                    <p className="text-[14px] text-[#5A6173]">
                      {isRunning
                        ? "Grounded web citations will appear here as the Searcher and Analyst retrieve pages."
                        : "No external source URLs were attached to this run."}
                    </p>
                  ) : (
                    <ol className="divide-y divide-[#DCDFE8] border-y border-[#DCDFE8]">
                      {sources.map((source) => {
                        const isHighlighted = highlightedSourceId === source.id;
                        return (
                          <li
                            key={source.id}
                            className={`py-4 transition-colors duration-[120ms] ${
                              isHighlighted ? "bg-[#EEF0FD]/60 px-3 -mx-3 rounded-[6px]" : ""
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span className="mt-0.5 text-[13px] font-semibold text-[#3347D6] tabular-nums">
                                [{source.id}]
                              </span>
                              <div className="min-w-0 flex-1">
                                <a
                                  href={source.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-baseline gap-1.5 text-[15px] font-semibold leading-[22px] text-[#161A23] transition-colors duration-[120ms] hover:text-[#3347D6] hover:underline underline-offset-4"
                                >
                                  <span>{source.title}</span>
                                  <ExternalLink
                                    className="inline h-3.5 w-3.5 shrink-0 translate-y-[1px] text-[#5A6173]"
                                    aria-hidden="true"
                                  />
                                </a>
                                <p className="mt-0.5 truncate text-[12px] text-[#5A6173]">
                                  {source.domain} · {source.url}
                                </p>
                                {source.snippet ? (
                                  <p className="mt-1.5 max-w-[65ch] text-[14px] leading-[21px] text-[#5A6173]">
                                    {source.snippet}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </section>
              ) : null}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
