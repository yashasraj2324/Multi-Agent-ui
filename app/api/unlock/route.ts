import { NextResponse } from "next/server";
import {
  getOrCreateSessionId,
  getSessionCookieName,
  verifyAndUnlockCode,
} from "@/lib/quota";

export async function POST(request: Request) {
  let body: { code?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const code = typeof body.code === "string" ? body.code : "";
  const { sessionId, cookieValue, isNew } = await getOrCreateSessionId();
  const result = verifyAndUnlockCode(sessionId, code);

  if (!result.ok) {
    const res = NextResponse.json(
      {
        error: "That access code was not recognized.",
        quota: result.status,
      },
      { status: 400 }
    );
    if (isNew) {
      res.cookies.set(getSessionCookieName(), cookieValue, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }
    return res;
  }

  const res = NextResponse.json({
    unlocked: true,
    quota: result.status,
  });
  res.cookies.set(getSessionCookieName(), cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
