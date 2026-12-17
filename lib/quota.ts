import crypto from "crypto";
import { cookies } from "next/headers";
import type { DemoQuotaStatus } from "./types";

export const DEMO_RUN_LIMIT = 3;
const SESSION_COOKIE = "mar_sid";

interface SessionQuotaRecord {
  used: number;
  unlocked: boolean;
  updatedAt: number;
}

const globalForQuota = globalThis as unknown as {
  __marQuotaStore?: Map<string, SessionQuotaRecord>;
};

const quotaStore =
  globalForQuota.__marQuotaStore ?? new Map<string, SessionQuotaRecord>();
if (!globalForQuota.__marQuotaStore) {
  globalForQuota.__marQuotaStore = quotaStore;
}

function getSigningSecret(): string {
  return (
    process.env.QUOTA_SECRET ||
    process.env.GEMINI_API_KEY ||
    "multi-agent-research-public-demo"
  );
}

function signSessionId(id: string): string {
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(id)
    .digest("hex")
    .slice(0, 16);
  return `${id}.${sig}`;
}

function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [id, sig] = parts;
  if (!id || !sig) return null;
  const expected = signSessionId(id).split(".")[1];
  if (sig.length !== expected.length) return null;
  if (
    crypto.timingSafeEqual(Buffer.from(sig, "utf8"), Buffer.from(expected, "utf8"))
  ) {
    return id;
  }
  return null;
}

export async function getOrCreateSessionId(): Promise<{
  sessionId: string;
  cookieValue: string;
  isNew: boolean;
}> {
  const cookieStore = await cookies();
  const existing = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  if (existing) {
    return {
      sessionId: existing,
      cookieValue: signSessionId(existing),
      isNew: false,
    };
  }
  const freshId = crypto.randomUUID();
  return {
    sessionId: freshId,
    cookieValue: signSessionId(freshId),
    isNew: true,
  };
}

export function getSessionCookieName(): string {
  return SESSION_COOKIE;
}

export function getQuotaStatus(sessionId: string): DemoQuotaStatus {
  const record = quotaStore.get(sessionId) ?? {
    used: 0,
    unlocked: false,
    updatedAt: Date.now(),
  };
  const remaining = record.unlocked
    ? DEMO_RUN_LIMIT
    : Math.max(0, DEMO_RUN_LIMIT - record.used);
  return {
    remaining,
    limit: DEMO_RUN_LIMIT,
    unlocked: record.unlocked,
  };
}

export function canStartRun(sessionId: string): boolean {
  const status = getQuotaStatus(sessionId);
  return status.unlocked || status.remaining > 0;
}

export function recordCompletedRun(sessionId: string): DemoQuotaStatus {
  const existing = quotaStore.get(sessionId) ?? {
    used: 0,
    unlocked: false,
    updatedAt: Date.now(),
  };
  const next: SessionQuotaRecord = {
    used: existing.unlocked ? existing.used : existing.used + 1,
    unlocked: existing.unlocked,
    updatedAt: Date.now(),
  };
  quotaStore.set(sessionId, next);
  return getQuotaStatus(sessionId);
}

export function verifyAndUnlockCode(
  sessionId: string,
  submittedCode: string
): { ok: boolean; status: DemoQuotaStatus } {
  const expected = (process.env.DEMO_ACCESS_CODE || "RESEARCH-2026").trim();
  const normalized = submittedCode.trim();
  if (!normalized || normalized.toLowerCase() !== expected.toLowerCase()) {
    return { ok: false, status: getQuotaStatus(sessionId) };
  }
  const existing = quotaStore.get(sessionId) ?? {
    used: 0,
    unlocked: false,
    updatedAt: Date.now(),
  };
  quotaStore.set(sessionId, {
    ...existing,
    unlocked: true,
    updatedAt: Date.now(),
  });
  return { ok: true, status: getQuotaStatus(sessionId) };
}
