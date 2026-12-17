import { NextResponse } from "next/server";
import {
  canStartRun,
  isQuotaConfigured,
  quotaSetCookie,
  quotaStatus,
  readQuotaState,
  withRunStarted,
} from "@/lib/quota";
import type { DemoQuotaStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A live run takes minutes. 300s is the ceiling on Vercel Hobby with Fluid
// Compute; raise it (up to 800) on Pro. See DEPLOY.md.
export const maxDuration = 300;

const MIN_QUESTION_CHARS = 12;
const MAX_QUESTION_CHARS = 280;
const HEARTBEAT_MS = 15_000;

interface FriendlyError {
  status: number;
  code: string;
  message: string;
  nextStep: string;
}

function fail(e: FriendlyError, quota?: DemoQuotaStatus) {
  return NextResponse.json(
    {
      error: e.code,
      message: e.message,
      counted: false,
      nextStep: e.nextStep,
      ...(quota ? { quota } : {}),
    },
    { status: e.status }
  );
}

const sse = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

/** Turns a refusal from the Python API into something a visitor can act on. */
async function describeBackendFailure(res: Response): Promise<FriendlyError> {
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    // Free hosts return an HTML "starting" page while a sleeping service wakes.
    return {
      status: 503,
      code: "BACKEND_WAKING",
      message: "The research service is waking up.",
      nextStep: "Wait about a minute and run it again, or open the finished sample.",
    };
  }
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
    nextStep?: string;
  };
  switch (data.error) {
    case "BUSY":
      return {
        status: 503,
        code: "BUSY",
        message: "Another report is being written right now.",
        nextStep: data.nextStep ?? "Wait a minute and try again, or open the finished sample.",
      };
    case "DAILY_CAP":
      return {
        status: 503,
        code: "DAILY_CAP",
        message: "Today's live runs are used up.",
        nextStep: data.nextStep ?? "Open the finished sample, or come back tomorrow.",
      };
    case "INVALID_QUESTION":
      return {
        status: 400,
        code: "INVALID_QUESTION",
        message: data.message ?? "That question could not be used.",
        nextStep: "Edit the question and try again.",
      };
    default:
      // 401 means BACKEND_SECRET differs between the two hosts. Do not tell visitors that.
      console.error("research backend refused request", res.status, data.error);
      return {
        status: 502,
        code: "BACKEND_ERROR",
        message: "The research service could not start this run.",
        nextStep: "Try again later, or open the finished sample.",
      };
  }
}

/**
 * Copies the backend's SSE stream to the browser. It adds the quota to the
 * `complete` event, sends a comment line every 15s so proxies keep the
 * connection open, and reports an error if the backend stops without finishing.
 */
function relay(upstream: Response, quota: DemoQuotaStatus, signal: AbortSignal) {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body!.getReader();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = "";
      let finished = false;
      let closed = false;
      const push = (text: string) => {
        if (!closed) controller.enqueue(encoder.encode(text));
      };
      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      const heartbeat = setInterval(() => push(": ping\n\n"), HEARTBEAT_MS);
      const onAbort = () => {
        reader.cancel().catch(() => {});
        close();
      };
      signal.addEventListener("abort", onAbort);

      push(sse({ type: "quota", quota }));

      const forward = (block: string) => {
        const line = block.split("\n").find((l) => l.startsWith("data: "));
        if (!line) return;
        try {
          const evt = JSON.parse(line.slice(6));
          if (evt.type === "complete") {
            finished = true;
            push(sse({ ...evt, quota }));
            return;
          }
          if (evt.type === "error") finished = true;
        } catch {
          return; // malformed event: drop it
        }
        push(`${block}\n\n`);
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() ?? "";
          blocks.forEach(forward);
        }
        if (buffer.trim()) forward(buffer);
        if (!finished && !signal.aborted) {
          push(
            sse({
              type: "error",
              message: "The research service stopped before the report was finished.",
              counted: true,
              nextStep: "Try again later, or open the finished sample.",
              code: "UPSTREAM_ERROR",
            })
          );
        }
      } catch (err) {
        if (!signal.aborted) {
          console.error("research stream failed", err);
          push(
            sse({
              type: "error",
              message: "The connection to the research service dropped.",
              counted: true,
              nextStep: "Try again later, or open the finished sample.",
              code: "UPSTREAM_ERROR",
            })
          );
        }
      } finally {
        signal.removeEventListener("abort", onAbort);
        close();
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });
}

export async function POST(request: Request) {
  const backendUrl = process.env.BACKEND_URL?.trim().replace(/\/+$/, "");
  const backendSecret = process.env.BACKEND_SECRET?.trim();
  if (!backendUrl || !backendSecret || !isQuotaConfigured()) {
    console.error("demo is not configured: set BACKEND_URL, BACKEND_SECRET and QUOTA_SECRET");
    return fail({
      status: 503,
      code: "NOT_CONFIGURED",
      message: "Live runs are not set up on this server yet.",
      nextStep: "Open the finished sample report instead.",
    });
  }

  let payload: { question?: unknown };
  try {
    payload = await request.json();
  } catch {
    return fail({
      status: 400,
      code: "INVALID_REQUEST",
      message: "Invalid JSON request body.",
      nextStep: "Reload the page and try again.",
    });
  }

  const question =
    typeof payload.question === "string" ? payload.question.replace(/\s+/g, " ").trim() : "";
  if (question.length < MIN_QUESTION_CHARS || question.length > MAX_QUESTION_CHARS) {
    return fail({
      status: 400,
      code: "INVALID_QUESTION",
      message: `Enter a question between ${MIN_QUESTION_CHARS} and ${MAX_QUESTION_CHARS} characters.`,
      nextStep: "Edit the question and try again.",
    });
  }

  const state = await readQuotaState();
  if (!canStartRun(state)) {
    return NextResponse.json(
      { error: "LIMIT_REACHED", quota: quotaStatus(state) },
      { status: 429 }
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${backendUrl}/research`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        "X-Backend-Secret": backendSecret,
      },
      body: JSON.stringify({ question }),
      signal: request.signal,
      cache: "no-store",
    });
  } catch (err) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    console.error("research backend unreachable", err);
    return fail(
      {
        status: 503,
        code: "BACKEND_WAKING",
        message: "The research service did not answer. It may be waking up.",
        nextStep: "Wait about a minute and run it again, or open the finished sample.",
      },
      quotaStatus(state)
    );
  }

  // Refused before any work started: not counted against the visitor.
  if (!upstream.ok || !upstream.body) {
    return fail(await describeBackendFailure(upstream), quotaStatus(state));
  }

  const next = withRunStarted(state);
  const headers = new Headers({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  });
  headers.append("Set-Cookie", quotaSetCookie(next));

  return new Response(relay(upstream, quotaStatus(next), request.signal), { headers });
}
