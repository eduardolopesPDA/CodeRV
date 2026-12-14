import { describe, expect, it } from "vitest";
import type { AiShortening } from "./schema";
import { validateShortenings } from "./shortenings";

const code = `export function ativos(usuarios: { nome: string; ativo: boolean }[]): string[] {
  const resultado: string[] = [];
  for (const u of usuarios) {
    if (u.ativo === true) {
      resultado.push(u.nome);
    }
  }
  return resultado;
}

export function rotulo(n: number): string {
  if (n > 0) {
    return "positivo";
  } else {
    return "não positivo";
  }
}
`;

const laco = `  const resultado: string[] = [];
  for (const u of usuarios) {
    if (u.ativo === true) {
      resultado.push(u.nome);
    }
  }
  return resultado;`;

const ifElse = `  if (n > 0) {
    return "positivo";
  } else {
    return "não positivo";
  }`;

const s = (title: string, before: string, after: string): AiShortening => ({ title, explanation: "-", before, after });

describe("validateShortenings", () => {
  it("aceita uma encurtação válida e calcula as linhas pelo trecho, não pela IA", () => {
    const { accepted, rejected } = validateShortenings(
      code,
      "typescript",
      [s("filter/map", laco, "  return usuarios.filter((u) => u.ativo).map((u) => u.nome);")],
      5
    );
    expect(rejected).toEqual([]);
    expect(accepted).toEqual([expect.objectContaining({ lineStart: 2, lineEnd: 8 })]);
  });

  it("acha o trecho mesmo com indentação diferente", () => {
    const { accepted } = validateShortenings(
      code,
      "typescript",
      [s("ternário", ifElse.replace(/^ {2}/gm, ""), 'return n > 0 ? "positivo" : "não positivo";')],
      5
    );
    expect(accepted[0]).toMatchObject({ lineStart: 12, lineEnd: 16 });
  });

  it.each([
    ["o trecho não existe", s("x", "if (x) { y(); }", "x && y();"), "não aparece no código"],
    ["o depois não é menor", s("x", "  if (n > 0) {", "  if (n > 0 && n !== 0 && true) {"), "não é menor"],
    ["a troca cria erro de tipo", s("x", ifElse, '  return n > 0 ? "positivo" : 0;'), "erro de tipo novo"],
  ])("rejeita quando %s", (_caso, shortening, reason) => {
    const { accepted, rejected } = validateShortenings(code, "typescript", [shortening], 5);
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toContain(reason);
  });

  it("rejeita a segunda encurtação que sobrepõe a primeira", () => {
    const { accepted, rejected } = validateShortenings(
      code,
      "typescript",
      [
        s("laço", laco, "  return usuarios.filter((u) => u.ativo).map((u) => u.nome);"),
        s("if", "    if (u.ativo === true) {", "    if (u.ativo) {"),
      ],
      5
    );
    expect(accepted.map((a) => a.title)).toEqual(["laço"]);
    expect(rejected[0].reason).toContain("sobrepõe");
  });

  it("respeita o máximo da profundidade", () => {
    const { accepted, rejected } = validateShortenings(
      code,
      "typescript",
      [s("a", "  return resultado;", "  return resultado"), s("b", '    return "positivo";', '    return "pos";')],
      1
    );
    expect(accepted.map((a) => a.title)).toEqual(["a"]);
    expect(rejected[0].reason).toContain("máximo de 1");
  });

  it("não roda checagem de tipos em Python", () => {
    const py = "def dobro(x):\n    resultado = x * 2\n    return resultado\n";
    const { accepted } = validateShortenings(
      py,
      "python",
      [s("inline", "    resultado = x * 2\n    return resultado", "    return x * 2")],
      5
    );
    expect(accepted[0]).toMatchObject({ lineStart: 2, lineEnd: 3 });
  });
});
