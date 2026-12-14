import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { EslintAnalyzer } from "./eslint.analyzer";
import { RuffAnalyzer } from "./ruff.analyzer";

const hasRuff = spawnSync("ruff", ["--version"]).status === 0;

describe("EslintAnalyzer", () => {
  it("aponta variável não definida com a linha", async () => {
    const findings = await new EslintAnalyzer().analyze("const a = 1;\nconsole.log(b);\n");
    expect(findings).toContainEqual(expect.objectContaining({ ruleId: "no-undef", line: 2, severity: "ALTA" }));
  });
});

describe("RuffAnalyzer", () => {
  it.skipIf(!hasRuff)("aponta import não usado com a linha", async () => {
    const findings = await new RuffAnalyzer().analyze("import os\n\nprint(1)\n");
    expect(findings).toContainEqual(expect.objectContaining({ ruleId: "F401", line: 1, category: "bugs" }));
  });

  it.skipIf(hasRuff)("sem o Ruff instalado, degrada para nenhum achado em vez de falhar", async () => {
    await expect(new RuffAnalyzer().analyze("import os\n")).resolves.toEqual([]);
  });
});
