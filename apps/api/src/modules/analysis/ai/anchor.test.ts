import { describe, expect, it } from "vitest";
import { anchorFindings } from "./anchor";
import type { AiFinding } from "./schema";

const code = ["function soma(a, b) {", "  return a - b;", "}", "", "const total = soma(1, 2);"].join("\n");

function finding(line: number | null, snippet: string | null): AiFinding {
  return {
    category: "bugs",
    severity: "MEDIA",
    line,
    snippet,
    description: "x",
    suggestion: null,
    recurring: false,
  };
}

describe("anchorFindings", () => {
  it("aceita o achado quando o trecho está na linha informada", () => {
    const { accepted, rejected } = anchorFindings(code, [finding(2, "return a - b;")]);
    expect(rejected).toEqual([]);
    expect(accepted).toEqual([expect.objectContaining({ line: 2, lineCorrected: false })]);
  });

  it("corrige a linha quando o trecho está em outra", () => {
    const { accepted } = anchorFindings(code, [finding(4, "return a - b;")]);
    expect(accepted).toEqual([expect.objectContaining({ line: 2, lineCorrected: true })]);
  });

  it("escolhe a ocorrência mais próxima da linha informada", () => {
    const repeated = ["x();", "y();", "x();", "z();", "x();"].join("\n");
    const { accepted } = anchorFindings(repeated, [finding(4, "x();")]);
    expect(accepted[0].line).toBe(3);
  });

  it("usa a primeira linha não vazia de um snippet com várias linhas", () => {
    const { accepted } = anchorFindings(code, [finding(1, "\n  return a - b;\n}")]);
    expect(accepted[0]).toMatchObject({ line: 2, lineCorrected: true });
  });

  it("rejeita quando o trecho não existe no código", () => {
    const { accepted, rejected } = anchorFindings(code, [finding(2, "return a * b;")]);
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toContain("não aparece no código");
  });

  it("rejeita achado com linha e sem snippet", () => {
    const { rejected } = anchorFindings(code, [finding(2, null)]);
    expect(rejected[0].reason).toContain("faltou o snippet");
  });

  it("aceita achado do arquivo todo (line null) sem conferir trecho", () => {
    const { accepted } = anchorFindings(code, [finding(null, null)]);
    expect(accepted).toEqual([expect.objectContaining({ line: null, lineCorrected: false })]);
  });
});
