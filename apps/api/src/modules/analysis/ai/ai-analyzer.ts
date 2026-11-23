import { callLLM as defaultCallLLM } from "./llm-client";
import { buildSystemPrompt, buildUserPrompt, BuildUserPromptInput } from "./prompt";
import { aiAnalysisResponseSchema, AiFinding } from "./schema";

export type LlmCaller = (systemPrompt: string, userPrompt: string) => Promise<string>;

function extractJson(raw: string): string {
  const fencedMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  return fencedMatch ? fencedMatch[1].trim() : raw.trim();
}

function parseFindings(raw: string): AiFinding[] {
  const json = extractJson(raw);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(json);
  } catch (err) {
    throw new Error(`Resposta da LLM não é um JSON válido: ${(err as Error).message}`);
  }

  const result = aiAnalysisResponseSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new Error(`Resposta da LLM não corresponde ao formato esperado: ${result.error.message}`);
  }

  return result.data.findings;
}

export async function runAiAnalysis(
  input: BuildUserPromptInput,
  callLLM: LlmCaller = defaultCallLLM
): Promise<AiFinding[]> {
  const systemPrompt = buildSystemPrompt();
  const userPrompt = buildUserPrompt(input);
  const raw = await callLLM(systemPrompt, userPrompt);
  return parseFindings(raw);
}
