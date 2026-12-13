import type { LlmCall } from "./llm-client";

// Preço do claude-haiku-5-5 em US$ por milhão de tokens. Duas faixas, escolhidas pelo
// tamanho do prompt (até 100K tokens ou acima). Cache: leitura 0,1× e escrita (5 min)
// 1,25× o preço de entrada. Conferir em platform.claude.com antes de mudar.
const PROMPT_TIER_LIMIT = 100_000;
const TIERS = {
  standard: { input: 0.1, output: 0.5 },
  long: { input: 0.5, output: 2.5 },
};

export function estimateCostUsd(usage: LlmCall["usage"]): number {
  const promptTokens = usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens;
  const price = promptTokens > PROMPT_TIER_LIMIT ? TIERS.long : TIERS.standard;
  const dollars =
    usage.input_tokens * price.input +
    usage.cache_read_input_tokens * price.input * 0.1 +
    usage.cache_creation_input_tokens * price.input * 1.25 +
    usage.output_tokens * price.output;
  return dollars / 1_000_000;
}
