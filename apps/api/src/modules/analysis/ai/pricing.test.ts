import { describe, expect, it } from "vitest";
import { estimateCostUsd } from "./pricing";

const MODEL = "claude-haiku-5-5";
const usage = (input: number, output = 0, cacheRead = 0, cacheWrite = 0) => ({
  input_tokens: input,
  output_tokens: output,
  cache_read_input_tokens: cacheRead,
  cache_creation_input_tokens: cacheWrite,
});

describe("estimateCostUsd", () => {
  it("cobra entrada e saída pela faixa de até 100K tokens", () => {
    // 50K de entrada a US$ 0,10/M + 10K de saída a US$ 0,50/M
    expect(estimateCostUsd(MODEL, usage(50_000, 10_000))).toBeCloseTo(0.005 + 0.005, 10);
  });

  it("leitura de cache custa 0,1× e escrita 1,25× o preço de entrada", () => {
    expect(estimateCostUsd(MODEL, usage(0, 0, 10_000, 0))).toBeCloseTo((10_000 * 0.1 * 0.1) / 1e6, 12);
    expect(estimateCostUsd(MODEL, usage(0, 0, 0, 10_000))).toBeCloseTo((10_000 * 0.1 * 1.25) / 1e6, 12);
  });

  it("a faixa é escolhida pelo prompt inteiro, cache incluído", () => {
    // 100K exatos ficam na faixa padrão; 1 token a mais (vindo do cache) muda tudo para a longa.
    expect(estimateCostUsd(MODEL, usage(100_000))).toBeCloseTo(0.01, 10);
    const longo = estimateCostUsd(MODEL, usage(100_000, 1_000, 1));
    expect(longo).toBeCloseTo((100_000 * 0.5 + 1 * 0.5 * 0.1 + 1_000 * 2.5) / 1e6, 10);
  });

  it("modelo sem preço cadastrado devolve null, não um valor errado", () => {
    expect(estimateCostUsd("modelo-desconhecido", usage(1_000, 1_000))).toBeNull();
  });

  it("aceita cache ausente (null) como zero", () => {
    expect(
      estimateCostUsd(MODEL, {
        input_tokens: 10_000,
        output_tokens: 0,
        cache_read_input_tokens: null,
        cache_creation_input_tokens: null,
      })
    ).toBeCloseTo(0.001, 10);
  });
});
