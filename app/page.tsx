import { ResearchWorkspace } from "@/components/ResearchWorkspace";
import { getOrCreateSessionId, getQuotaStatus } from "@/lib/quota";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { sessionId } = await getOrCreateSessionId();
  const initialQuota = getQuotaStatus(sessionId);

  return <ResearchWorkspace initialQuota={initialQuota} />;
}
