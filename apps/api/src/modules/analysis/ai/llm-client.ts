import Anthropic from "@anthropic-ai/sdk";
import { AI_OUTPUT_FORMAT } from "./schema";

export const MODEL = "claude-haiku-5-5";
const REQUEST_TIMEOUT_MS = 60_000;
// Prazo total da análise, retries do SDK incluídos (o front espera até 90s).
const ANALYSIS_DEADLINE_MS = 75_000;

export type Effort = "low" | "medium" | "high";

export class AiRefusalError extends Error {}
export class AiTruncatedError extends Error {}

// Dados da chamada que o app e o eval usam para custo, prazo e diagnóstico.
export interface LlmCall {
  text: string;
  model: string;
  stopReason: string | null;
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens: number;
    cache_creation_input_tokens: number;
  };
}

let client: Anthropic | null = null;

// A credencial vem de ANTHROPIC_API_KEY (ou do login da CLI `ant`), resolvida pelo SDK.
function getClient(): Anthropic {
  client ??= new Anthropic({ timeout: REQUEST_TIMEOUT_MS });
  return client;
}

export async function callLLM(systemPrompt: string, userPrompt: string, effort: Effort): Promise<LlmCall> {
  const response = await getClient().messages.create(
    {
      model: MODEL,
      max_tokens: 16000,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
      output_config: { effort, format: AI_OUTPUT_FORMAT },
    },
    { signal: AbortSignal.timeout(ANALYSIS_DEADLINE_MS) }
  );

  if (response.stop_reason === "refusal") {
    throw new AiRefusalError("A IA recusou a análise deste código");
  }
  if (response.stop_reason === "max_tokens") {
    throw new AiTruncatedError("A resposta da IA foi cortada no limite de tokens");
  }

  const text = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");
  if (!text) {
    throw new Error(`Resposta da LLM sem texto (stop_reason: ${response.stop_reason})`);
  }

  return {
    text,
    model: response.model,
    stopReason: response.stop_reason,
    usage: {
      input_tokens: response.usage.input_tokens,
      output_tokens: response.usage.output_tokens,
      cache_read_input_tokens: response.usage.cache_read_input_tokens ?? 0,
      cache_creation_input_tokens: response.usage.cache_creation_input_tokens ?? 0,
    },
  };
}
