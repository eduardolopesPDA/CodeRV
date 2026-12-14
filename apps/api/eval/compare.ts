// Compara duas variantes do eval caso a caso (pareado) e marca regressões.
// Uso (em apps/api): npx tsx eval/compare.ts <base> <variante> [<base2> ...]
//   ex.: npx tsx eval/compare.ts v4 v5           (contra a anterior)
//        npx tsx eval/compare.ts ref-1 v5        (contra a referência aceita, ver NOTES.md)
// Com mais de dois nomes, compara o último contra cada um dos anteriores.
//
// Regra (NOTES.md): uma variante não entra se alguma métrica tiver REGRESSÃO contra a
// anterior ou contra a referência. ATENÇÃO não barra, mas precisa de explicação.
import { readFileSync } from "node:fs";
import path from "node:path";
import { estimateCostUsd } from "../src/modules/analysis/ai/pricing";

const FLOW = path.resolve(__dirname, "../../../.claude/hillclimb/review");

const METRICS: { id: string; better: "higher" | "lower" }[] = [
  { id: "iscas_ok", better: "higher" },
  { id: "recall", better: "higher" },
  { id: "linha_exata", better: "higher" },
  { id: "limpo_ok", better: "higher" },
  { id: "enxuto_ok", better: "higher" },
  { id: "encurta_ok", better: "higher" },
  { id: "passos_ok", better: "higher" },
  { id: "recusa", better: "lower" },
];

// Queda pontual acima disto vira ATENÇÃO, mesmo dentro do ruído.
const ATTENTION_DROP = 0.05;

interface Row {
  prompt_id: string;
  status: string;
  model: string;
  usage: Record<string, number>;
  latency_s: number;
  ai_findings?: number;
  tool_calls?: number;
  grade: Record<string, number>;
}

function load(variant: string): Row[] {
  const file = path.join(FLOW, variant, "results.jsonl");
  return readFileSync(file, "utf-8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as Row)
    .filter((row) => row.status === "ok");
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

// t de Student bicaudal 95% (gl 1..30); acima disso, 1,96. Com 8 casos limpos o 1,96 estreitaria demais o IC.
const T95 = [
  12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.2, 2.18, 2.16, 2.14, 2.13, 2.12, 2.11, 2.1, 2.09, 2.09,
  2.08, 2.07, 2.07, 2.06, 2.06, 2.06, 2.05, 2.05, 2.05, 2.04,
];
const t95 = (df: number) => (df >= 1 && df <= T95.length ? T95[df - 1] : 1.96);

function perCase(rows: Row[], metric: string): Map<string, number> {
  const acc = new Map<string, number[]>();
  for (const row of rows) {
    if (!(metric in row.grade)) continue;
    acc.set(row.prompt_id, [...(acc.get(row.prompt_id) ?? []), row.grade[metric]]);
  }
  return new Map([...acc].map(([id, values]) => [id, mean(values)]));
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

function compare(baseName: string, variantName: string): boolean {
  const base = load(baseName);
  const variant = load(variantName);
  console.log(`\n=== ${baseName} (${base.length} execuções) → ${variantName} (${variant.length} execuções)`);
  console.log("métrica        base   variante   diferença pareada (IC 95%)   casos");

  let regression = false;
  for (const { id, better } of METRICS) {
    const a = perCase(base, id);
    const b = perCase(variant, id);
    const common = [...a.keys()].filter((key) => b.has(key)).sort();
    if (common.length === 0) continue;
    const diffs = common.map((key) => b.get(key)! - a.get(key)!);
    const d = mean(diffs);
    const sd = diffs.length > 1 ? Math.sqrt(diffs.reduce((s, x) => s + (x - d) ** 2, 0) / (diffs.length - 1)) : NaN;
    const half = (t95(diffs.length - 1) * sd) / Math.sqrt(diffs.length);
    // "Melhora" positiva: para recusa (menor é melhor) o sinal se inverte.
    const gain = better === "higher" ? d : -d;
    const worseBeyondNoise = gain + half < 0;
    const flag = worseBeyondNoise ? "  << REGRESSÃO" : gain <= -ATTENTION_DROP ? "  < ATENÇÃO" : "";
    if (worseBeyondNoise) regression = true;
    const meanA = mean(common.map((key) => a.get(key)!));
    const meanB = mean(common.map((key) => b.get(key)!));
    console.log(
      `${id.padEnd(12)} ${pct(meanA).padStart(6)} ${pct(meanB).padStart(10)}   ${(d >= 0 ? "+" : "") + (d * 100).toFixed(1)} ±${(half * 100).toFixed(1)} pts`.padEnd(
        62
      ) + `n=${common.length}${flag}`
    );
  }

  for (const [name, rows] of [
    [baseName, base],
    [variantName, variant],
  ] as const) {
    const costs = rows
      .map((row) => estimateCostUsd(row.model, row.usage as never))
      .filter((c): c is number => c !== null);
    console.log(
      `${name}: custo mediano US$ ${median(costs).toFixed(5)} | latência mediana ${median(rows.map((r) => r.latency_s)).toFixed(1)}s` +
        ` | achados IA ${rows.reduce((s, r) => s + (r.ai_findings ?? 0), 0)} | ferramentas ${rows.reduce((s, r) => s + (r.tool_calls ?? 0), 0)}`
    );
  }

  console.log("Casos que mudaram (média das repetições):");
  for (const id of ["iscas_ok", "recall", "limpo_ok", "enxuto_ok", "encurta_ok"]) {
    const a = perCase(base, id);
    const b = perCase(variant, id);
    for (const key of [...a.keys()].filter((k) => b.has(k)).sort()) {
      if (Math.abs(b.get(key)! - a.get(key)!) > 1e-9) {
        console.log(`  ${id.padEnd(9)} ${key.padEnd(22)} ${a.get(key)!.toFixed(2)} → ${b.get(key)!.toFixed(2)}`);
      }
    }
  }
  return regression;
}

const names = process.argv.slice(2);
if (names.length < 2) {
  console.error("uso: npx tsx eval/compare.ts <base> [<base2> ...] <variante>");
  process.exit(2);
}
const variantName = names[names.length - 1];
const regressed = names
  .slice(0, -1)
  .map((base) => compare(base, variantName))
  .some(Boolean);
console.log(regressed ? `\n${variantName}: REGRESSÃO — não entra.` : `\n${variantName}: sem regressão.`);
process.exitCode = regressed ? 1 : 0;
