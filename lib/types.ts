export type AgentStageId =
  | "planner"
  | "searcher"
  | "analyst"
  | "verifier"
  | "writer";

export type StageStatus = "pending" | "active" | "completed" | "failed";

export interface AgentStageState {
  id: AgentStageId;
  label: string;
  role: string;
  status: StageStatus;
  durationMs?: number;
  summary?: string;
}

export interface ActivityEntry {
  id: string;
  timestampMs: number;
  stage: AgentStageId;
  agentName: string;
  message: string;
  detail?: string;
  status: "info" | "done" | "error";
}

export interface ResearchSource {
  id: number;
  title: string;
  url: string;
  domain: string;
  snippet?: string;
}

export interface ResearchReport {
  id: string;
  question: string;
  title: string;
  executiveSummary: string;
  bodyMarkdown: string;
  sources: ResearchSource[];
  stages: AgentStageState[];
  activityLog: ActivityEntry[];
  /** Null for saved samples: the saved file has no timing data. */
  totalDurationMs: number | null;
  isSample?: boolean;
  createdAt: string;
}

export interface DemoQuotaStatus {
  remaining: number;
  limit: number;
  unlocked: boolean;
  /** False when the operator has not set an access code. */
  canUnlock: boolean;
}

export type ResearchStreamEvent =
  | {
      type: "quota";
      quota: DemoQuotaStatus;
    }
  | {
      type: "stage";
      stage: AgentStageId;
      status: StageStatus;
      durationMs?: number;
      summary?: string;
    }
  | {
      type: "log";
      entry: ActivityEntry;
    }
  | {
      type: "sources";
      sources: ResearchSource[];
    }
  | {
      type: "report_meta";
      title: string;
      executiveSummary: string;
    }
  | {
      type: "report_delta";
      text: string;
    }
  | {
      type: "complete";
      totalDurationMs: number;
      quota: DemoQuotaStatus;
    }
  | {
      type: "error";
      message: string;
      counted: boolean;
      nextStep: string;
      code?: string;
      stage?: AgentStageId;
    };
