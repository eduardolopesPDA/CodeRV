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

  it("enxerga erro de tipo novo mesmo quando o trecho já tem mais de 20 erros", () => {
    // Nomes do projeto que não estão no trecho geram muitos "Cannot find name"; antes, só os 20
    // primeiros diagnósticos entravam na comparação e um erro novo no fim passava.
    const muitosErros = Array.from({ length: 22 }, (_, i) => `export const v${i} = naoExiste${i};`).join("\n");
    const fim =
      "export function total(xs: number[]): number {\n  let soma = 0;\n  for (const x of xs) soma += x;\n  return soma;\n}";
    const codigo = `${muitosErros}\n${fim}\n`;
    const { accepted, rejected } = validateShortenings(
      codigo,
      "typescript",
      [s("reduce", "  let soma = 0;\n  for (const x of xs) soma += x;\n  return soma;", "  return String(xs);")],
      5
    );
    expect(accepted).toEqual([]);
    expect(rejected[0].reason).toContain("erro de tipo novo");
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

  it("bloco repetido: cada sugestão vai para uma cópia diferente", () => {
    const bloco = "  if (x === true) {\n    return 1;\n  }";
    const repetido = `function a(x: boolean) {\n${bloco}\n  return 0;\n}\nfunction b(x: boolean) {\n${bloco}\n  return 0;\n}\n`;
    const { accepted, rejected } = validateShortenings(
      repetido,
      "typescript",
      [s("primeira", bloco, "  if (x) return 1;"), s("segunda", bloco, "  if (x) return 1;")],
      5
    );
    expect(rejected).toEqual([]);
    expect(accepted.map((a) => [a.lineStart, a.lineEnd])).toEqual([
      [2, 4],
      [8, 10],
    ]);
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
