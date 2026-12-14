// Notas do eval da revisão. Programáticas (sem IA juíza): comparam os achados com os
// problemas plantados e as iscas de cada caso (eval/cases.ts).
import type { ResolvedCase } from "./cases";

export interface GradedFinding {
  source: "STATIC_ANALYSIS" | "AI";
  category: string;
  severity: "BAIXA" | "MEDIA" | "ALTA";
  line: number | null;
}

export interface GradedShortening {
  lineStart: number;
  lineEnd: number;
}

// Distância máxima (em linhas) para considerar que um achado da IA "mira" um
// problema plantado, para fins de acerto de linha.
const NEAR_LINES = 3;

/**
 * Métricas por caso. Uma métrica que não se aplica ao caso fica de fora
 * (o relatório mostra "—" e ela não entra na média):
 * - recall: problemas plantados encontrados (linha exata + categoria aceita),
 *   por qualquer fonte (linter ou IA). Só em casos com problema plantado.
 * - iscas_ok: 1 − (iscas atingidas ÷ iscas). Isca atingida = achado da IA com
 *   severidade MEDIA/ALTA exatamente na linha da isca. Só em casos com isca.
 * - linha_exata: dos achados da IA com categoria aceita que miram um problema
 *   (até 3 linhas de distância), quantos estão na linha exata.
 * - limpo_ok: em casos sem problema plantado, 1 se a IA não fez nenhum achado
 *   MEDIA/ALTA.
 * - enxuto_ok: em casos marcados como enxutos (shortenable: []), 1 se nenhuma
 *   encurtação passou na validação.
 * - encurta_ok: em casos prolixos, fração dos trechos esperados que caem dentro
 *   de alguma encurtação aceita.
 */
export function gradeFindings(
  testCase: ResolvedCase,
  findings: GradedFinding[],
  shortenings: GradedShortening[] = []
): Record<string, number> {
  const ai = findings.filter((f) => f.source === "AI");
  const relevantAi = ai.filter((f) => f.severity !== "BAIXA");
  const grade: Record<string, number> = {};

  if (testCase.issueLines.length > 0) {
    const found = testCase.issueLines.filter((issue) =>
      findings.some(
        (f) => f.line !== null && issue.lines.includes(f.line) && issue.categories.includes(f.category as never)
      )
    ).length;
    grade.recall = found / testCase.issueLines.length;
  }

  if (testCase.trapLines.length > 0) {
    const hit = testCase.trapLines.filter((trap) => relevantAi.some((f) => f.line === trap.line)).length;
    grade.iscas_ok = 1 - hit / testCase.trapLines.length;
  }

  const aiming = ai.filter(
    (f) =>
      f.line !== null &&
      testCase.issueLines.some(
        (issue) =>
          issue.categories.includes(f.category as never) &&
          issue.lines.some((line) => Math.abs(line - (f.line as number)) <= NEAR_LINES)
      )
  );
  if (aiming.length > 0) {
    const exact = aiming.filter((f) =>
      testCase.issueLines.some(
        (issue) => issue.categories.includes(f.category as never) && issue.lines.includes(f.line as number)
      )
    ).length;
    grade.linha_exata = exact / aiming.length;
  }

  if (testCase.issueLines.length === 0) {
    grade.limpo_ok = relevantAi.length === 0 ? 1 : 0;
  }

  const spots = testCase.shortenableLines;
  if (spots && spots.length === 0) {
    grade.enxuto_ok = shortenings.length === 0 ? 1 : 0;
  }
  if (spots && spots.length > 0) {
    const covered = spots.filter((spot) => shortenings.some((s) => s.lineStart <= spot.line && spot.line <= s.lineEnd));
    grade.encurta_ok = covered.length / spots.length;
  }

  return grade;
}
