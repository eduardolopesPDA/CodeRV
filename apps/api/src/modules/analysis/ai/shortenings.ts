import type { AiShortening } from "./schema";
import { CheckedLanguage, typeCheck } from "./type-check";

// Validação das encurtações (docs/specs/coderv-com-claude.md, §9.1). Não dá para provar que o
// comportamento é o mesmo; o que dá para garantir é que o trecho existe, que fica menor e,
// em TS/JS, que a troca não cria erro de tipo novo.

export interface ValidShortening extends AiShortening {
  lineStart: number;
  lineEnd: number;
}

export interface RejectedShortening {
  shortening: AiShortening;
  reason: string;
}

const TYPE_CHECKED = new Set<string>(["typescript", "javascript"]);

// Linhas sem espaços nas pontas e sem linhas vazias no começo e no fim.
function normalizedLines(text: string): string[] {
  const lines = text.split("\n").map((line) => line.trim());
  while (lines.length > 0 && lines[0] === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

// Posição (1-based) do trecho no código, comparando linha a linha sem espaços nas pontas.
// Não confiamos em linha informada pela IA.
function locate(codeLines: string[], before: string): { lineStart: number; lineEnd: number } | null {
  const target = normalizedLines(before);
  if (target.length === 0) return null;
  const trimmed = codeLines.map((line) => line.trim());
  for (let start = 0; start + target.length <= trimmed.length; start++) {
    if (target.every((line, offset) => trimmed[start + offset] === line)) {
      return { lineStart: start + 1, lineEnd: start + target.length };
    }
  }
  return null;
}

const compactLength = (text: string) => text.replace(/\s+/g, "").length;

// Diagnósticos como multiconjunto de "código: mensagem": a troca muda os números de linha,
// então comparamos o que o compilador diz, não onde.
function diagnosticKeys(code: string, language: CheckedLanguage): Map<string, number> {
  const keys = new Map<string, number>();
  for (const d of typeCheck(code, language).diagnostics) {
    const key = `${d.code}: ${d.message}`;
    keys.set(key, (keys.get(key) ?? 0) + 1);
  }
  return keys;
}

function introducesTypeError(original: Map<string, number>, changed: Map<string, number>): boolean {
  return [...changed].some(([key, count]) => count > (original.get(key) ?? 0));
}

export function validateShortenings(
  code: string,
  language: string,
  shortenings: AiShortening[],
  max: number
): { accepted: ValidShortening[]; rejected: RejectedShortening[] } {
  const codeLines = code.split("\n");
  const accepted: ValidShortening[] = [];
  const rejected: RejectedShortening[] = [];
  const checkTypes = TYPE_CHECKED.has(language);
  let originalDiagnostics: Map<string, number> | null = null;

  for (const shortening of shortenings) {
    const reject = (reason: string) => rejected.push({ shortening, reason });

    const position = locate(codeLines, shortening.before);
    if (!position) {
      reject("o trecho \"antes\" não aparece no código");
      continue;
    }
    if (compactLength(shortening.after) >= compactLength(shortening.before)) {
      reject("o trecho \"depois\" não é menor que o \"antes\"");
      continue;
    }
    if (accepted.some((other) => position.lineStart <= other.lineEnd && other.lineStart <= position.lineEnd)) {
      reject("sobrepõe outra encurtação");
      continue;
    }
    if (accepted.length >= max) {
      reject(`passa do máximo de ${max} encurtações desta profundidade`);
      continue;
    }
    if (checkTypes) {
      const changed = [
        ...codeLines.slice(0, position.lineStart - 1),
        ...shortening.after.split("\n"),
        ...codeLines.slice(position.lineEnd),
      ].join("\n");
      originalDiagnostics ??= diagnosticKeys(code, language as CheckedLanguage);
      if (introducesTypeError(originalDiagnostics, diagnosticKeys(changed, language as CheckedLanguage))) {
        reject("a troca cria erro de tipo novo");
        continue;
      }
    }
    accepted.push({ ...shortening, ...position });
  }

  return { accepted, rejected };
}
