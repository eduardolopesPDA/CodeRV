import { describe, expect, it } from "vitest";
import { matchesTitle, specDownloadName, specFileName } from "./spec";

describe("matchesTitle", () => {
  it("ignora acentos, maiúsculas e espaços nas pontas", () => {
    expect(matchesTitle("Correção do Login", "  correcao do login ")).toBe(
      true,
    );
    expect(matchesTitle("Correção do Login", "")).toBe(true);
    expect(matchesTitle("Correção do Login", "pagamento")).toBe(false);
  });
});

describe("specDownloadName", () => {
  it("usa o título próprio, e o projeto quando o título é o automático", () => {
    const date = "2026-12-14T15:00:00Z";
    expect(specDownloadName("Corrigir o login", "Loja", date)).toBe(
      "spec-corrigir-o-login-2026-12-14.md",
    );
    expect(
      specDownloadName("3 tarefas da revisão de 14/12/2026", "Loja", date),
    ).toBe("spec-loja-2026-12-14.md");
  });
});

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
