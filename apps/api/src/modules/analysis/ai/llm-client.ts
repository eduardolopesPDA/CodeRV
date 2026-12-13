import Anthropic from "@anthropic-ai/sdk";
import { AI_OUTPUT_FORMAT } from "./schema";

export const MODEL = "claude-haiku-5-5";
const REQUEST_TIMEOUT_MS = 60_000;
// Prazo total da análise, retries do SDK incluídos (o front espera até 90s).
const ANALYSIS_DEADLINE_MS = 75_000;

export type Effort = "low" | "medium" | "high";

export class AiRefusalError extends Error {}

let client: Anthropic | null = null;

// A credencial vem de ANTHROPIC_API_KEY (ou do login da CLI `ant`), resolvida pelo SDK.
function getClient(): Anthropic {
  client ??= new Anthropic({ timeout: REQUEST_TIMEOUT_MS });
  return client;
}

export async function callLLM(systemPrompt: string, userPrompt: string, effort: Effort): Promise<string> {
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

  const text = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");
  if (!text) {
    throw new Error(`Resposta da LLM sem texto (stop_reason: ${response.stop_reason})`);
  }

  return text;
}
