import { NextResponse } from "next/server";
import {
  codeMatches,
  isQuotaConfigured,
  isUnlockEnabled,
  noteUnlockAttempt,
  quotaSetCookie,
  quotaStatus,
  readQuotaState,
  tooManyFailedUnlocks,
  withFailedUnlock,
  withUnlocked,
} from "@/lib/quota";

export const dynamic = "force-dynamic";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: Request) {
  if (!isQuotaConfigured() || !isUnlockEnabled()) {
    return NextResponse.json(
      { error: "Access codes are not enabled for this demo." },
      { status: 404 }
    );
  }

  let body: { code?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
  const code = typeof body.code === "string" ? body.code.slice(0, 200) : "";

  const state = await readQuotaState();
  if (tooManyFailedUnlocks(state) || !noteUnlockAttempt(clientIp(request))) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later.", quota: quotaStatus(state) },
      { status: 429 }
    );
  }

  if (!codeMatches(code)) {
    const next = withFailedUnlock(state);
    const res = NextResponse.json(
      { error: "That access code was not recognized.", quota: quotaStatus(next) },
      { status: 400 }
    );
    res.headers.append("Set-Cookie", quotaSetCookie(next));
    return res;
  }

  const next = withUnlocked(state);
  const res = NextResponse.json({ unlocked: true, quota: quotaStatus(next) });
  res.headers.append("Set-Cookie", quotaSetCookie(next));
  return res;
}
