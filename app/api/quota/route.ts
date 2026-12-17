import { NextResponse } from "next/server";
import { quotaStatus, readQuotaState } from "@/lib/quota";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readQuotaState();
  return NextResponse.json({ quota: quotaStatus(state) });
}
