import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-haiku-5-5";
const REQUEST_TIMEOUT_MS = 60_000;
// Prazo total da revisão por IA, com todas as rodadas e retries do SDK (o front espera até 90s).
export const ANALYSIS_DEADLINE_MS = 75_000;

export type Effort = "low" | "medium" | "high";

export class AiRefusalError extends Error {}
export class AiTruncatedError extends Error {}

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
}

let client: Anthropic | null = null;

// A credencial vem de ANTHROPIC_API_KEY (ou do login da CLI `ant`), resolvida pelo SDK.
export function getClient(): Anthropic {
  client ??= new Anthropic({ timeout: REQUEST_TIMEOUT_MS });
  return client;
}
