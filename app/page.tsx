import { ResearchWorkspace } from "@/components/ResearchWorkspace";
import { quotaStatus, readQuotaState } from "@/lib/quota";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialQuota = quotaStatus(await readQuotaState());
  return <ResearchWorkspace initialQuota={initialQuota} />;
}
