// Testa as notas sem chamar a IA: um "oráculo" (achados perfeitos) tem que tirar nota
// máxima, uma resposta vazia tem que zerar o recall, e achados nas iscas têm que contar.
// Uso (em apps/api): npx tsx eval/grade-selftest.ts
import { loadCases } from "./cases";
import { gradeFindings, GradedFinding } from "./grade";

const cases = loadCases();
let failures = 0;
const check = (label: string, ok: boolean) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FALHOU"} ${label}`);
};

for (const c of cases) {
  const oracle: GradedFinding[] = c.issueLines.map((issue) => ({
    source: "AI",
    category: issue.categories[0],
    severity: "ALTA",
    line: issue.lines[0],
  }));
  const g = gradeFindings(c, oracle);

  if (c.issueLines.length > 0) {
    check(`${c.id}: oráculo → recall 1`, g.recall === 1);
    check(`${c.id}: oráculo → linha_exata 1`, g.linha_exata === 1);
    check(`${c.id}: vazio → recall 0`, gradeFindings(c, []).recall === 0);
  } else {
    check(`${c.id}: caso limpo sem achados → limpo_ok 1`, gradeFindings(c, []).limpo_ok === 1);
  }
  if (c.trapLines.length > 0) {
    check(`${c.id}: oráculo não atinge isca → iscas_ok 1`, g.iscas_ok === 1);
    const onTraps: GradedFinding[] = c.trapLines.map((t) => ({
      source: "AI",
      category: "bugs",
      severity: "MEDIA",
      line: t.line,
    }));
    check(`${c.id}: achado MEDIA em todas as iscas → iscas_ok 0`, gradeFindings(c, onTraps).iscas_ok === 0);
    const lowOnTraps = onTraps.map((f) => ({ ...f, severity: "BAIXA" as const }));
    check(`${c.id}: achado BAIXA em isca não conta → iscas_ok 1`, gradeFindings(c, lowOnTraps).iscas_ok === 1);
  }
}

// Linha vizinha: achado mirando o problema mas 1 linha ao lado não pode valer recall.
const first = cases.find((c) => c.issueLines.length > 0)!;
const issue = first.issueLines[0];
const offByOne: GradedFinding[] = [
  { source: "AI", category: issue.categories[0], severity: "ALTA", line: issue.lines[0] + 1 },
];
const offGrade = gradeFindings(first, offByOne);
check(
  `${first.id}: linha vizinha → não conta no recall`,
  offGrade.recall === 0 || first.issueLines[0].lines.includes(issue.lines[0] + 1)
);
check(
  `${first.id}: linha vizinha → linha_exata < 1`,
  (offGrade.linha_exata ?? 0) < 1 || issue.lines.includes(issue.lines[0] + 1)
);

// Encurtações: enxuto_ok nos casos enxutos, encurta_ok nos prolixos.
for (const c of cases) {
  const spots = c.shortenableLines;
  if (!spots) continue;
  if (spots.length === 0) {
    check(`${c.id}: enxuto sem encurtação → enxuto_ok 1`, gradeFindings(c, [], []).enxuto_ok === 1);
    check(
      `${c.id}: enxuto com encurtação → enxuto_ok 0`,
      gradeFindings(c, [], [{ lineStart: 1, lineEnd: 1 }]).enxuto_ok === 0
    );
  } else {
    const all = spots.map((spot) => ({ lineStart: spot.line, lineEnd: spot.line + 2 }));
    check(`${c.id}: cobre todos os trechos → encurta_ok 1`, gradeFindings(c, [], all).encurta_ok === 1);
    check(`${c.id}: nenhuma encurtação → encurta_ok 0`, gradeFindings(c, [], []).encurta_ok === 0);
    const beside = [{ lineStart: spots[0].line + 1, lineEnd: spots[0].line + 1 }];
    check(`${c.id}: encurtação ao lado do trecho não cobre`, (gradeFindings(c, [], beside).encurta_ok ?? 0) < 1);
  }
}

console.log(failures === 0 ? "\nTodas as checagens passaram." : `\n${failures} checagem(ns) falharam.`);
process.exit(failures === 0 ? 0 : 1);
