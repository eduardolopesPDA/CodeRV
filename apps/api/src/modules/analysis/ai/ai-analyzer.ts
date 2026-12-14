import type { Depth } from "@prisma/client";
import type { Effort } from "./llm-client";
import { buildSystemPrompt, buildUserPrompt, BuildUserPromptInput, ProjectContext } from "./prompt";
import { runReviewLoop, ReviewLoopResult } from "./review-loop";
import { validateShortenings, ValidShortening } from "./shortenings";
import type { ToolContext } from "./tools";

export type AiAnalysisInput = Omit<BuildUserPromptInput, "previousAnalyses" | "maxShortenings"> & {
  projectContext?: ProjectContext;
  history?: ToolContext["history"];
  // Pedir encurtações (padrão: sim).
  shortenings?: boolean;
};

export type AiAnalysisResult = Omit<ReviewLoopResult, "shortenings"> & {
  shortenings: ValidShortening[];
  // Encurtações descartadas pela validação (§9.1).
  droppedShortenings: number;
};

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

const MAX_SHORTENINGS_BY_DEPTH: Record<Depth, number> = {
  RAPIDA: 3,
  PADRAO: 5,
  DETALHADA: 8,
};

export async function runAiAnalysis(input: AiAnalysisInput): Promise<AiAnalysisResult> {
  const history = input.history ?? null;
  const maxShortenings = input.shortenings === false ? 0 : MAX_SHORTENINGS_BY_DEPTH[input.depth];
  const result = await runReviewLoop({
    system: buildSystemPrompt(input.projectContext),
    user: buildUserPrompt({ ...input, previousAnalyses: history?.previousAnalyses ?? 0, maxShortenings }),
    code: input.code,
    language: input.language,
    history,
    effort: EFFORT_BY_DEPTH[input.depth],
    maxRounds: MAX_ROUNDS_BY_DEPTH[input.depth],
  });
  const { accepted, rejected } = validateShortenings(input.code, input.language, result.shortenings, maxShortenings);
  return { ...result, shortenings: accepted, droppedShortenings: rejected.length };
}
