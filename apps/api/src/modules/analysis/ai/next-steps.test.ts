import { describe, expect, it } from "vitest";
import { nextStepLimits, validateNextSteps } from "./next-steps";
import type { AiNextStep } from "./schema";

const step = (kind: AiNextStep["kind"], title: string): AiNextStep => ({
  kind,
  title,
  rationale: "r",
  effort: "pequeno",
});

describe("validateNextSteps", () => {
  it("mantém a ordem da IA e corta o que passa do limite de cada tipo", () => {
    const steps = [
      step("melhoria", "m1"),
      step("funcionalidade", "f1"),
      step("melhoria", "m2"),
      step("funcionalidade", "f2"),
      step("melhoria", "m3"),
    ];
    const { accepted, dropped } = validateNextSteps(steps, { improvements: 2, features: 1 });
    expect(accepted.map((s) => s.title)).toEqual(["m1", "f1", "m2"]);
    expect(dropped).toBe(2);
  });

  it("descarta título repetido (sem diferenciar maiúsculas e espaços) e título vazio", () => {
    const steps = [step("melhoria", "Tratar erros"), step("funcionalidade", " tratar ERROS "), step("melhoria", "  ")];
    const { accepted, dropped } = validateNextSteps(steps, { improvements: 5, features: 5 });
    expect(accepted.map((s) => s.title)).toEqual(["Tratar erros"]);
    expect(dropped).toBe(2);
  });

  it("com limites zerados não aceita nada", () => {
    expect(validateNextSteps([step("melhoria", "m")], { improvements: 0, features: 0 }).accepted).toEqual([]);
  });
});

describe("nextStepLimits", () => {
  it("segue a profundidade quando o projeto tem contexto", () => {
    expect(nextStepLimits("RAPIDA", { requested: true, hasProjectContext: true })).toEqual({
      improvements: 3,
      features: 2,
    });
    expect(nextStepLimits("DETALHADA", { requested: true, hasProjectContext: true })).toEqual({
      improvements: 5,
      features: 5,
    });
  });

  it("sem contexto do projeto, no máximo 2 funcionalidades", () => {
    expect(nextStepLimits("DETALHADA", { requested: true, hasProjectContext: false })).toEqual({
      improvements: 5,
      features: 2,
    });
  });

  it("zera tudo quando o usuário não pediu", () => {
    expect(nextStepLimits("PADRAO", { requested: false, hasProjectContext: true })).toEqual({
      improvements: 0,
      features: 0,
    });
  });
});
