import { NextResponse } from "next/server";
import {
  getOrCreateSessionId,
  getQuotaStatus,
  getSessionCookieName,
} from "@/lib/quota";

export async function GET() {
  const { sessionId, cookieValue, isNew } = await getOrCreateSessionId();
  const quota = getQuotaStatus(sessionId);

  const res = NextResponse.json({ quota });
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
