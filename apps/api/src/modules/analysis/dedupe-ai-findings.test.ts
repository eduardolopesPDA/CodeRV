import { describe, expect, it, vi } from "vitest";
import type { AiFinding } from "./ai/schema";
import type { StaticFinding } from "./analyzers/analyzer.interface";
import { filterDuplicateAiFindings } from "./dedupe-ai-findings";

const ai = (line: number | null, category: AiFinding["category"]): AiFinding => ({
  category,
  severity: "MEDIA",
  line,
  snippet: null,
  description: `achado da IA na linha ${line}`,
  suggestion: null,
  recurring: false,
});

const staticFinding = (line: number, category: StaticFinding["category"]): StaticFinding => ({
  ruleId: "regra",
  category,
  severity: "BAIXA",
  line,
  description: "achado do linter",
});

describe("filterDuplicateAiFindings", () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);

  it("descarta o achado da IA na mesma linha e categoria de um achado do linter", () => {
    const result = filterDuplicateAiFindings([ai(3, "bugs")], [staticFinding(3, "bugs")]);
    expect(result).toEqual([]);
  });

  it("mantém outra categoria na mesma linha (ex.: segurança onde o linter só viu estilo)", () => {
    const result = filterDuplicateAiFindings([ai(3, "seguranca")], [staticFinding(3, "legibilidade")]);
    expect(result).toEqual([ai(3, "seguranca")]);
  });

  it("mantém a mesma categoria em outra linha", () => {
    expect(filterDuplicateAiFindings([ai(4, "bugs")], [staticFinding(3, "bugs")])).toHaveLength(1);
  });

  it("mantém achado do arquivo todo (linha null)", () => {
    expect(filterDuplicateAiFindings([ai(null, "bugs")], [staticFinding(1, "bugs")])).toHaveLength(1);
  });

  it("sem achados do linter, não descarta nada", () => {
    const findings = [ai(1, "bugs"), ai(2, "performance")];
    expect(filterDuplicateAiFindings(findings, [])).toEqual(findings);
  });
});
