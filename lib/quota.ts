import crypto from "crypto";
import { cookies } from "next/headers";
import type { DemoQuotaStatus } from "./types";

/**
 * Per-visitor run allowance, kept in a signed cookie.
 *
 * This is a courtesy limit, not a security boundary: a visitor can clear
 * cookies to start over. The real cost guard is the Python API's global daily
 * cap and concurrency limit, plus the spend cap on the model deployment.
 *
 * Required env: QUOTA_SECRET (16+ chars). Optional: DEMO_FREE_RUNS (default 1),
 * DEMO_UNLOCKED_RUNS (default 10), DEMO_ACCESS_CODE (unset = unlocking off).
 */

export const QUOTA_COOKIE = "mar_quota";
const COOKIE_MAX_AGE_S = 60 * 60 * 24 * 7;
const MAX_FAILED_UNLOCKS = 5;

export interface QuotaState {
  /** Runs started by this browser. */
  used: number;
  /** True once a valid access code was entered. */
  unlocked: boolean;
  /** Wrong access codes entered so far. */
  failed: number;
}

const FRESH: QuotaState = { used: 0, unlocked: false, failed: 0 };

function intFromEnv(name: string, fallback: number, max = 1000): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(n, max);
}

export function freeRuns(): number {
  return intFromEnv("DEMO_FREE_RUNS", 1);
}

export function unlockedRuns(): number {
  return intFromEnv("DEMO_UNLOCKED_RUNS", 10);
}

/** Unlocking only works when the operator has set a code. */
export function isUnlockEnabled(): boolean {
  return Boolean(process.env.DEMO_ACCESS_CODE?.trim());
}

function getSecret(): string | null {
  const secret = process.env.QUOTA_SECRET?.trim();
  return secret && secret.length >= 16 ? secret : null;
}

/** False when QUOTA_SECRET is missing or too short. Live runs are refused then. */
export function isQuotaConfigured(): boolean {
  return getSecret() !== null;
}

function sign(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

function encode(state: QuotaState, secret: string): string {
  const payload = Buffer.from(JSON.stringify(state), "utf8").toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

function decode(token: string | undefined, secret: string): QuotaState | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = sign(payload, secret);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const raw = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const used = Number(raw.used);
    const failed = Number(raw.failed);
    if (!Number.isInteger(used) || used < 0 || !Number.isInteger(failed) || failed < 0) {
      return null;
    }
    return { used, unlocked: raw.unlocked === true, failed };
  } catch {
    return null;
  }
}

/** Reads this visitor's state. A missing, forged or unreadable cookie counts as fresh. */
export async function readQuotaState(): Promise<QuotaState> {
  const secret = getSecret();
  if (!secret) return { ...FRESH };
  const store = await cookies();
  return decode(store.get(QUOTA_COOKIE)?.value, secret) ?? { ...FRESH };
}

export function quotaStatus(state: QuotaState): DemoQuotaStatus {
  const limit = state.unlocked ? unlockedRuns() : freeRuns();
  return {
    remaining: Math.max(0, limit - state.used),
    limit,
    unlocked: state.unlocked,
    canUnlock: isUnlockEnabled(),
  };
}

export function canStartRun(state: QuotaState): boolean {
  return quotaStatus(state).remaining > 0;
}

/** The run is counted when it starts, so closing the tab does not refund it. */
export function withRunStarted(state: QuotaState): QuotaState {
  return { ...state, used: state.used + 1 };
}

export function withUnlocked(state: QuotaState): QuotaState {
  return { ...state, unlocked: true, failed: 0 };
}

export function withFailedUnlock(state: QuotaState): QuotaState {
  return { ...state, failed: state.failed + 1 };
}

export function tooManyFailedUnlocks(state: QuotaState): boolean {
  return state.failed >= MAX_FAILED_UNLOCKS;
}

/** Value for a Set-Cookie header. Throws if QUOTA_SECRET is not set. */
export function quotaSetCookie(state: QuotaState): string {
  const secret = getSecret();
  if (!secret) throw new Error("QUOTA_SECRET_MISSING");
  const parts = [
    `${QUOTA_COOKIE}=${encode(state, secret)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${COOKIE_MAX_AGE_S}`,
  ];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  return parts.join("; ");
}

/** Constant-time check of a submitted code against DEMO_ACCESS_CODE. */
export function codeMatches(submitted: string): boolean {
  const expected = process.env.DEMO_ACCESS_CODE?.trim();
  const given = submitted.trim();
  if (!expected || !given) return false;
  const digest = (s: string) =>
    crypto.createHash("sha256").update(s.toLowerCase()).digest();
  return crypto.timingSafeEqual(digest(given), digest(expected));
}

// Best-effort brute-force brake per IP. In memory, so each serverless instance
// keeps its own count and a restart clears it. The cookie counter above and the
// length of the code are the other layers.
const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_WINDOW = 10;

export function noteUnlockAttempt(ip: string): boolean {
  const now = Date.now();
  if (attempts.size > 5000) {
    for (const [key, v] of attempts) if (v.resetAt < now) attempts.delete(key);
  }
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= MAX_ATTEMPTS_PER_WINDOW;
}
