import { NextResponse } from "next/server";
import {
  formatGeminiError,
  getGeminiClient,
  hasConfiguredGeminiKey,
} from "@/lib/gemini";
import {
  canStartRun,
  getOrCreateSessionId,
  getQuotaStatus,
  getSessionCookieName,
  recordCompletedRun,
} from "@/lib/quota";
import type {
  AgentStageId,
  ResearchSource,
  ResearchStreamEvent,
} from "@/lib/types";

export const runtime = "nodejs";

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

function mergeGroundedSources(
  steps: unknown[] | undefined,
  existing: ResearchSource[]
): ResearchSource[] {
  const byUrl = new Map<string, ResearchSource>();
  for (const s of existing) {
    byUrl.set(s.url, s);
  }

  for (const rawStep of steps ?? []) {
    const step = rawStep as {
      type?: string;
      content?: Array<{
        type?: string;
        text?: string;
        annotations?: Array<{
          type?: string;
          url?: string;
          title?: string;
        }>;
      }>;
    };
    if (step.type === "model_output") {
      for (const block of step.content ?? []) {
        if (block.type === "text") {
          for (const ann of block.annotations ?? []) {
            if (ann.type === "url_citation" && ann.url) {
              if (!byUrl.has(ann.url)) {
                const domain = extractDomain(ann.url);
                byUrl.set(ann.url, {
                  id: byUrl.size + 1,
                  title: ann.title?.trim() || domain,
                  url: ann.url,
                  domain,
                });
              }
            }
          }
        }
      }
    }
  }

  return Array.from(byUrl.values());
}

export async function POST(request: Request) {
  let payload: { question?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const question =
    typeof payload.question === "string" ? payload.question.trim() : "";
  if (question.length < 6 || question.length > 500) {
    return NextResponse.json(
      {
        error:
          "Please enter a research question between 6 and 500 characters.",
      },
      { status: 400 }
    );
  }

  const { sessionId, cookieValue, isNew } = await getOrCreateSessionId();
  const initialQuota = getQuotaStatus(sessionId);

  if (!canStartRun(sessionId)) {
    return NextResponse.json(
      {
        error: "LIMIT_REACHED",
        quota: initialQuota,
      },
      { status: 429 }
    );
  }

  if (!hasConfiguredGeminiKey()) {
    return NextResponse.json(
      {
        error: "GEMINI_API_KEY_MISSING",
        message: "No Gemini API key is configured on the server.",
        counted: false,
        nextStep:
          "Add GEMINI_API_KEY in Settings > Secrets, or open a finished sample report.",
      },
      { status: 503 }
    );
  }

  const encoder = new TextEncoder();
  const runStartMs = Date.now();
  let currentStage: AgentStageId = "planner";

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ResearchStreamEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // Stream already closed
        }
      };

      const logEvent = (
        stage: AgentStageId,
        agentName: string,
        message: string,
        status: "info" | "done" | "error",
        detail?: string
      ) => {
        send({
          type: "log",
          entry: {
            id: `${stage}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestampMs: Date.now() - runStartMs,
            stage,
            agentName,
            message,
            detail,
            status,
          },
        });
      };

      const ensureNotAborted = () => {
        if (request.signal.aborted) {
          throw new Error("ABORTED");
        }
      };

      try {
        const ai = getGeminiClient();
        send({ type: "quota", quota: initialQuota });

        // STAGE 1: PLANNER
        currentStage = "planner";
        const plannerStart = Date.now();
        send({ type: "stage", stage: "planner", status: "active" });
        logEvent(
          "planner",
          "Planner",
          "Decomposing question into search queries and evaluation axes",
          "info"
        );

        const plannerInteraction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: `Create a tight, technical research plan for this question: "${question}"`,
          system_instruction:
            "You are a senior engineering research planner. Produce a sentence-case report title, 3 concrete search queries for live web retrieval, and 3 to 4 technical evaluation axes. Keep queries specific and free of hype.",
          generation_config: { thinking_level: "low" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                reportTitle: { type: "string" },
                searchQueries: {
                  type: "array",
                  items: { type: "string" },
                },
                evaluationAxes: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["reportTitle", "searchQueries", "evaluationAxes"],
            },
          },
        });

        ensureNotAborted();

        const planRaw = plannerInteraction.output_text?.trim() || "{}";
        const plan = JSON.parse(planRaw) as {
          reportTitle?: string;
          searchQueries?: string[];
          evaluationAxes?: string[];
        };

        const reportTitle = (plan.reportTitle || question).trim();
        const searchQueries = (plan.searchQueries ?? [question]).slice(0, 3);
        const evaluationAxes = (
          plan.evaluationAxes ?? [
            "Architecture and performance",
            "Trade-offs and constraints",
            "Operational considerations",
          ]
        ).slice(0, 4);

        const plannerMs = Date.now() - plannerStart;
        logEvent(
          "planner",
          "Planner",
          `Planned ${searchQueries.length} search queries across ${evaluationAxes.length} axes`,
          "done",
          `Axes: ${evaluationAxes.join(", ")}`
        );
        send({
          type: "stage",
          stage: "planner",
          status: "completed",
          durationMs: plannerMs,
          summary: `${searchQueries.length} queries, ${evaluationAxes.length} axes`,
        });

        // STAGE 2: SEARCHER
        currentStage = "searcher";
        const searcherStart = Date.now();
        send({ type: "stage", stage: "searcher", status: "active" });
        logEvent(
          "searcher",
          "Searcher",
          "Running Google Search grounding across primary sources",
          "info",
          searchQueries.join(" | ")
        );

        const searchInteraction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: [
            `Research question: ${question}`,
            `Search queries to investigate:`,
            ...searchQueries.map((q, i) => `${i + 1}. ${q}`),
            `Return factual findings, primary technical documentation details, concrete numbers/benchmarks where available, and clearly attribute facts.`,
          ].join("\n"),
          system_instruction:
            "You are a technical web researcher. Use Google Search to gather grounded facts, benchmarks, specifications, and engineering trade-offs from credible primary sources.",
          tools: [{ type: "google_search" }],
          generation_config: { thinking_level: "low" },
          store: false,
        });

        ensureNotAborted();

        let sources = mergeGroundedSources(
          searchInteraction.steps as unknown[] | undefined,
          []
        );
        const searchNotes = searchInteraction.output_text ?? "";

        if (sources.length > 0) {
          send({ type: "sources", sources });
        }

        const searcherMs = Date.now() - searcherStart;
        logEvent(
          "searcher",
          "Searcher",
          `Collected ${sources.length} grounded web sources`,
          "done",
          sources
            .slice(0, 5)
            .map((s) => s.domain)
            .join(", ") || "Synthesized web evidence"
        );
        send({
          type: "stage",
          stage: "searcher",
          status: "completed",
          durationMs: searcherMs,
          summary: `${sources.length} sources retrieved`,
        });

        // STAGE 3: ANALYST
        currentStage = "analyst";
        const analystStart = Date.now();
        send({ type: "stage", stage: "analyst", status: "active" });
        logEvent(
          "analyst",
          "Analyst",
          "Cross-referencing evidence against evaluation axes",
          "info"
        );

        const analystInteraction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: [
            `Question: ${question}`,
            `Evaluation axes: ${evaluationAxes.join("; ")}`,
            `Collected sources:`,
            ...sources.map((s) => `[${s.id}] ${s.title} (${s.url})`),
            ``,
            `Initial search findings:`,
            searchNotes,
            ``,
            `Analyze the evidence across every axis. Run targeted search if specific benchmark numbers, constraints, or counterarguments are missing. Output dense technical notes mapping claims to source numbers [1], [2], etc.`,
          ].join("\n"),
          system_instruction:
            "You are a senior systems analyst. Extract concrete comparisons, failure modes, quantitative bounds, and edge cases. Do not invent numbers that are not supported by search results.",
          tools: [{ type: "google_search" }],
          generation_config: { thinking_level: "low" },
          store: false,
        });

        ensureNotAborted();

        sources = mergeGroundedSources(
          analystInteraction.steps as unknown[] | undefined,
          sources
        );
        if (sources.length > 0) {
          send({ type: "sources", sources });
        }
        const analysisNotes = analystInteraction.output_text ?? "";

        const analystMs = Date.now() - analystStart;
        logEvent(
          "analyst",
          "Analyst",
          "Extracted comparative trade-offs and technical constraints",
          "done",
          `Source pool updated to ${sources.length} citations`
        );
        send({
          type: "stage",
          stage: "analyst",
          status: "completed",
          durationMs: analystMs,
          summary: `Analyzed ${evaluationAxes.length} axes`,
        });

        // STAGE 4: VERIFIER
        currentStage = "verifier";
        const verifierStart = Date.now();
        send({ type: "stage", stage: "verifier", status: "active" });
        logEvent(
          "verifier",
          "Verifier",
          "Auditing claims, citations, and missing caveats",
          "info"
        );

        const verifierInteraction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: [
            `Question: ${question}`,
            `Title: ${reportTitle}`,
            `Available numbered sources:`,
            ...sources.map((s) => `[${s.id}] ${s.title} — ${s.url}`),
            ``,
            `Analyst notes:`,
            analysisNotes,
          ].join("\n"),
          system_instruction:
            "You are an editorial fact-checker. Audit the analyst notes against the numbered sources, list any caveats or limitations where evidence is bounded, and write a crisp 2-to-3 sentence executiveSummary in plain, direct engineering prose (no hype, no emojis).",
          generation_config: { thinking_level: "low" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                executiveSummary: { type: "string" },
                verifiedPointsCount: { type: "integer" },
                caveats: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: [
                "executiveSummary",
                "verifiedPointsCount",
                "caveats",
              ],
            },
          },
        });

        ensureNotAborted();

        const verifyRaw = verifierInteraction.output_text?.trim() || "{}";
        const verification = JSON.parse(verifyRaw) as {
          executiveSummary?: string;
          verifiedPointsCount?: number;
          caveats?: string[];
        };

        const executiveSummary = (
          verification.executiveSummary ||
          "Summary synthesized from grounded web sources."
        ).trim();
        const caveats = verification.caveats ?? [];

        send({
          type: "report_meta",
          title: reportTitle,
          executiveSummary,
        });

        const verifierMs = Date.now() - verifierStart;
        logEvent(
          "verifier",
          "Verifier",
          `Verified ${verification.verifiedPointsCount ?? sources.length} claims and flagged ${caveats.length} caveats`,
          "done",
          caveats[0]
        );
        send({
          type: "stage",
          stage: "verifier",
          status: "completed",
          durationMs: verifierMs,
          summary: `${caveats.length} caveats noted`,
        });

        // STAGE 5: WRITER (STREAMED)
        currentStage = "writer";
        const writerStart = Date.now();
        send({ type: "stage", stage: "writer", status: "active" });
        logEvent(
          "writer",
          "Writer",
          "Streaming cited technical brief",
          "info"
        );

        const writerStream = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: [
            `Write the body of a technical research brief answering: "${question}"`,
            `Report Title (already displayed separately, do NOT repeat H1): ${reportTitle}`,
            `Executive Summary (already displayed separately, do NOT repeat it): ${executiveSummary}`,
            `Evaluation Axes: ${evaluationAxes.join("; ")}`,
            `Verified Caveats to weave in: ${caveats.join(" | ") || "None"}`,
            `Numbered Sources (cite inline using [1], [2], etc. ONLY using IDs from this list):`,
            ...(sources.length > 0
              ? sources.map((s) => `[${s.id}] ${s.title} (${s.url})`)
              : ["No external URLs returned; keep claims conservative and transparent."]),
            ``,
            `Analyst Findings:`,
            analysisNotes,
          ].join("\n"),
          system_instruction:
            "You are a technical editorial writer for senior engineers. Write 3 to 4 well-structured sections using Markdown ## headings (sentence case headings, no numbering prefixes, no H1 title, no repeating the executive summary, no trailing References section). Include a clean Markdown comparison table if comparing options. Cite facts inline with [1], [2] matching the provided source numbers. Tone: calm, precise, direct, zero marketing hype, zero emojis.",
          generation_config: { thinking_level: "low" },
          stream: true,
          store: false,
        });

        for await (const event of writerStream) {
          ensureNotAborted();
          if (
            event.event_type === "step.delta" &&
            event.delta?.type === "text" &&
            event.delta.text
          ) {
            send({ type: "report_delta", text: event.delta.text });
          }
        }

        ensureNotAborted();

        const writerMs = Date.now() - writerStart;
        const totalDurationMs = Date.now() - runStartMs;
        logEvent(
          "writer",
          "Writer",
          "Finished technical brief and synchronized citations",
          "done"
        );
        send({
          type: "stage",
          stage: "writer",
          status: "completed",
          durationMs: writerMs,
          summary: "Brief complete",
        });

        const updatedQuota = recordCompletedRun(sessionId);
        send({
          type: "complete",
          totalDurationMs,
          quota: updatedQuota,
        });
      } catch (err) {
        const formatted = formatGeminiError(err);
        send({
          type: "stage",
          stage: currentStage,
          status: "failed",
        });
        logEvent(
          currentStage,
          currentStage.charAt(0).toUpperCase() + currentStage.slice(1),
          formatted.message,
          "error",
          formatted.nextStep
        );
        send({
          type: "error",
          message: formatted.message,
          counted: false,
          nextStep: formatted.nextStep,
          code: formatted.code,
          stage: currentStage,
        });
      } finally {
        try {
          controller.close();
        } catch {
          // Ignore close error
        }
      }
    },
  });

  const headers = new Headers({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });

  if (isNew) {
    headers.set(
      "Set-Cookie",
      `${getSessionCookieName()}=${cookieValue}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`
    );
  }

  return new Response(stream, { headers });
}
