import { describe, expect, it } from "vitest";
import { specFileName } from "./spec";

describe("specFileName", () => {
  it("tira acentos e símbolos do nome do projeto", () => {
    expect(specFileName("API de Cobrança (v2)", "2026-12-14T15:00:00Z")).toBe(
      "spec-api-de-cobranca-v2-2026-12-14.md",
    );
  });

  it("usa a data de São Paulo e um nome padrão quando não sobra nada", () => {
    expect(specFileName("***", "2026-12-15T02:30:00Z")).toBe(
      "spec-projeto-2026-12-14.md",
    );
  });
});
