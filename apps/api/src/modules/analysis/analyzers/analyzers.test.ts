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

  it("ignora configuração dentro do código (regex do usuário travaria a API)", async () => {
    // Sem a correção, 27 letras já levam alguns segundos (30 passam de 2 minutos).
    const code = `/* eslint id-match: ["error", "^(a+)+b$"] */\nconst ${"a".repeat(27)}c = 1;\n`;
    const started = Date.now();
    await new EslintAnalyzer().analyze(code);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("ignora eslint-disable no código do usuário", async () => {
    const findings = await new EslintAnalyzer().analyze("/* eslint-disable */\nconsole.log(b);\n");
    expect(findings).toContainEqual(expect.objectContaining({ ruleId: "no-undef", line: 2 }));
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
