import type { Depth } from "@prisma/client";
import type { Effort } from "./llm-client";
import { buildSystemPrompt, buildUserPrompt, BuildUserPromptInput, ProjectContext } from "./prompt";
import { runReviewLoop, ReviewLoopResult } from "./review-loop";

const EFFORT_BY_DEPTH: Record<Depth, Effort> = {
  RAPIDA: "low",
  PADRAO: "medium",
  DETALHADA: "high",
};

// Máximo de chamadas à API por análise (ferramentas e correção incluídas).
const MAX_ROUNDS_BY_DEPTH: Record<Depth, number> = {
  RAPIDA: 2,
  PADRAO: 4,
  DETALHADA: 6,
};

export function runAiAnalysis(input: BuildUserPromptInput & { projectContext?: ProjectContext }): Promise<ReviewLoopResult> {
  return runReviewLoop({
    system: buildSystemPrompt(input.projectContext),
    user: buildUserPrompt(input),
    code: input.code,
    language: input.language,
    effort: EFFORT_BY_DEPTH[input.depth],
    maxRounds: MAX_ROUNDS_BY_DEPTH[input.depth],
  });
}
