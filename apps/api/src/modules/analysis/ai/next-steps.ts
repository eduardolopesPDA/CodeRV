import type { Depth } from "@prisma/client";
import type { AiNextStep } from "./schema";

// Validação dos próximos passos (docs/specs/coderv-com-claude.md, §9.2). Determinística:
// limite por tipo e título repetido. "Não repetir um achado" fica no prompt e é conferido
// no eval: os textos nunca são iguais, e uma regra por código descartaria sugestões boas.

export interface NextStepLimits {
  improvements: number;
  features: number;
}

const MAX_BY_DEPTH: Record<Depth, NextStepLimits> = {
  RAPIDA: { improvements: 3, features: 2 },
  PADRAO: { improvements: 5, features: 3 },
  DETALHADA: { improvements: 5, features: 5 },
};

// Sem contexto do projeto, a IA só vê o trecho: no máximo 2 funcionalidades.
const MAX_FEATURES_WITHOUT_CONTEXT = 2;

export function nextStepLimits(
  depth: Depth,
  { requested, hasProjectContext }: { requested: boolean; hasProjectContext: boolean }
): NextStepLimits {
  if (!requested) return { improvements: 0, features: 0 };
  const limits = MAX_BY_DEPTH[depth];
  if (hasProjectContext) return limits;
  return { ...limits, features: Math.min(limits.features, MAX_FEATURES_WITHOUT_CONTEXT) };
}

const normalizeTitle = (title: string) => title.trim().toLowerCase();

// Mantém a ordem da IA (prioridade). Corta o que passar do limite de cada tipo e o título repetido.
export function validateNextSteps(
  steps: AiNextStep[],
  limits: NextStepLimits
): { accepted: AiNextStep[]; dropped: number } {
  const accepted: AiNextStep[] = [];
  const titles = new Set<string>();
  const count = { melhoria: 0, funcionalidade: 0 };
  const max = { melhoria: limits.improvements, funcionalidade: limits.features };

  for (const step of steps) {
    const title = normalizeTitle(step.title);
    if (!title || titles.has(title) || count[step.kind] >= max[step.kind]) continue;
    titles.add(title);
    count[step.kind] += 1;
    accepted.push(step);
  }
  return { accepted, dropped: steps.length - accepted.length };
}
