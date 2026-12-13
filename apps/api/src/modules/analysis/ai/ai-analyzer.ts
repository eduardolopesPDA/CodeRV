import type { Depth } from "@prisma/client";
import { callLLM as defaultCallLLM, Effort, LlmCall } from "./llm-client";
import { buildSystemPrompt, buildUserPrompt, BuildUserPromptInput } from "./prompt";
import { aiAnalysisResponseSchema, AiFinding } from "./schema";

export type LlmCaller = (systemPrompt: string, userPrompt: string, effort: Effort) => Promise<LlmCall>;

export interface AiAnalysisResult {
  findings: AiFinding[];
  call: Omit<LlmCall, "text">;
}

const EFFORT_BY_DEPTH: Record<Depth, Effort> = {
  RAPIDA: "low",
  PADRAO: "medium",
  DETALHADA: "high",
};

function parseFindings(raw: string): AiFinding[] {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Resposta da LLM não é um JSON válido: ${(err as Error).message}`);
  }

  const result = aiAnalysisResponseSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new Error(`Resposta da LLM não corresponde ao formato esperado: ${result.error.message}`);
  }

  // Linha inválida (0 ou negativa) vira "arquivo todo" em vez de derrubar a análise.
  return result.data.findings.map((finding) => ({
    ...finding,
    line: finding.line !== null && finding.line > 0 ? finding.line : null,
  }));
}

export async function runAiAnalysis(
  input: BuildUserPromptInput,
  callLLM: LlmCaller = defaultCallLLM
): Promise<AiAnalysisResult> {
  const { text, ...call } = await callLLM(
    buildSystemPrompt(),
    buildUserPrompt(input),
    EFFORT_BY_DEPTH[input.depth]
  );
  return { findings: parseFindings(text), call };
}
