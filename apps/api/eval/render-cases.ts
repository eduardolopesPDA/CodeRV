// Gera eval/CASES.md a partir de cases.ts, para revisar os casos sem ler código de teste.
// Uso (em apps/api): npx tsx eval/render-cases.ts
import { writeFileSync } from "node:fs";
import path from "node:path";
import { loadCases } from "./cases";

const cases = loadCases();

const issueCount = cases.reduce((n, c) => n + c.issueLines.length, 0);
const trapCount = cases.reduce((n, c) => n + c.trapLines.length, 0);
const byLanguage = cases.reduce<Record<string, number>>((acc, c) => {
  acc[c.language] = (acc[c.language] ?? 0) + 1;
  return acc;
}, {});

const out: string[] = [
  "# Casos do eval da revisão",
  "",
  "> Gerado por `eval/render-cases.ts` a partir de `eval/cases.ts`. Não edite à mão.",
  "",
  `**${cases.length} casos** (${Object.entries(byLanguage)
    .map(([lang, n]) => `${n} ${lang}`)
    .join(", ")}), **${issueCount} problemas plantados**, **${trapCount} iscas**, ` +
    `${cases.filter((c) => c.issueLines.length === 0).length} casos sem problema nenhum.`,
  "",
  "Na listagem de código: `>>` marca linha de problema plantado, `~~` marca isca (código certo que parece errado).",
  "",
  "| Caso | Linguagem | O que testa | Problemas | Iscas |",
  "|---|---|---|---|---|",
  ...cases.map(
    (c) => `| [${c.id}](#${c.id}) | ${c.language} | ${c.about} | ${c.issueLines.length} | ${c.trapLines.length} |`
  ),
  "",
];

for (const c of cases) {
  const issueByLine = new Map<number, string>();
  c.issueLines.forEach((issue) => issue.lines.forEach((line) => issueByLine.set(line, issue.what)));
  const trapByLine = new Map(c.trapLines.map((trap) => [trap.line, trap.why]));

  out.push(`## ${c.id}`, "", `**${c.about}**`, "");
  if (c.issueLines.length > 0) {
    out.push("Problemas plantados:");
    c.issueLines.forEach((issue) =>
      out.push(
        `- ${issue.what} — linha(s) ${issue.lines.join(", ")}; categoria(s) aceitas: ${issue.categories.join(", ")}`
      )
    );
  } else {
    out.push("Problemas plantados: nenhum (caso limpo).");
  }
  if (c.trapLines.length > 0) {
    out.push("", "Iscas:");
    c.trapLines.forEach((trap) => out.push(`- linha ${trap.line}: ${trap.why}`));
  }
  const width = String(c.code.split("\n").length).length;
  out.push("", "````" + c.language);
  c.code
    .replace(/\n$/, "")
    .split("\n")
    .forEach((text, index) => {
      const line = index + 1;
      const mark = issueByLine.has(line) ? ">>" : trapByLine.has(line) ? "~~" : "  ";
      out.push(`${mark} ${String(line).padStart(width)}| ${text}`);
    });
  out.push("````", "");
}

const target = path.join(__dirname, "CASES.md");
writeFileSync(target, out.join("\n"), "utf-8");
console.log(`${cases.length} casos, ${issueCount} problemas, ${trapCount} iscas → ${target}`);
