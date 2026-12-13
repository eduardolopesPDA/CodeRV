import type { LlmCall } from "./llm-client";

// Preço em US$ por milhão de tokens, por modelo. Duas faixas, escolhidas pelo tamanho
// do prompt (até 100K tokens ou acima). Cache: leitura 0,1× e escrita (5 min) 1,25× o
// preço de entrada. Conferir em platform.claude.com antes de mudar ou incluir modelos.
const PROMPT_TIER_LIMIT = 100_000;
const PRICES: Record<string, { standard: Rate; long: Rate }> = {
  "claude-haiku-5-5": {
    standard: { input: 0.1, output: 0.5 },
    long: { input: 0.5, output: 2.5 },
  },
};

interface Rate {
  input: number;
  output: number;
}

// Calculado a partir do modelo que de fato respondeu. Modelo sem preço cadastrado
// devolve null (a tela omite o custo) em vez de um valor errado.
export function estimateCostUsd(model: string, usage: LlmCall["usage"]): number | null {
  const prices = PRICES[model];
  if (!prices) return null;

  const promptTokens = usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens;
  const price = promptTokens > PROMPT_TIER_LIMIT ? prices.long : prices.standard;
  const dollars =
    usage.input_tokens * price.input +
    usage.cache_read_input_tokens * price.input * 0.1 +
    usage.cache_creation_input_tokens * price.input * 1.25 +
    usage.output_tokens * price.output;
  return dollars / 1_000_000;
}
