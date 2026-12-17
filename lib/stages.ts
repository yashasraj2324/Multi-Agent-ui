import type { AgentStageId, AgentStageState } from "./types";

/**
 * The five stages the UI shows, in the order the pipeline runs them.
 * The ids are fixed by the stream contract; the labels describe what the
 * Python pipeline (multi_agent_research_system) really does at each step.
 */
interface StageDef {
  id: AgentStageId;
  label: string;
  role: string;
  description: string;
}

export const STAGE_DEFS: StageDef[] = [
  {
    id: "planner",
    label: "Planner",
    role: "Splits the question into search tasks",
    description:
      "Breaks the question into a small set of focused subtasks, each with its own search objective.",
  },
  {
    id: "searcher",
    label: "Search agents",
    role: "Read the web in parallel",
    description:
      "One search agent per subtask runs in parallel. Each searches the web through Tavily (and arXiv for academic claims) and returns findings with source URLs.",
  },
  {
    id: "analyst",
    label: "Summarizer",
    role: "Merges findings into one brief",
    description:
      "Combines every agent's findings into a single brief and removes duplicate sources.",
  },
  {
    id: "writer",
    label: "Writers",
    role: "Outline, then sections in parallel",
    description:
      "An outliner plans the report sections, then one writer per section drafts it in parallel with inline numbered citations. The sections are compiled into one report.",
  },
  {
    id: "verifier",
    label: "Critique",
    role: "Scores the draft, flags weak spots",
    description:
      "A critique agent reads the finished report and notes weaknesses and missing angles. It does not re-check each citation against its page.",
  },
];

export function createInitialStages(): AgentStageState[] {
  return STAGE_DEFS.map(({ id, label, role }) => ({
    id,
    label,
    role,
    status: "pending" as const,
  }));
}

export function createCompletedStages(): AgentStageState[] {
  return createInitialStages().map((s) => ({ ...s, status: "completed" as const }));
}
