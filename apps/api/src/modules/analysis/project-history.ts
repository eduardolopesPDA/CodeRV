import { prisma } from "../../infra/prisma/client";

// Resumo das revisões anteriores de um projeto para a ferramenta project_history
// (docs/specs/coderv-com-claude.md, §7.2). Determinístico: só contagens e trechos salvos.
// Quem chama já conferiu que o projeto é do usuário.

const ANALYSES_SUMMARIZED = 10;
const ANALYSES_WITH_AI_DETAILS = 3; // achados de IA e próximos passos
const TOP_LINTER_RULES = 5;
const DESCRIPTION_MAX_CHARS = 150;

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

// Títulos dos próximos passos salvos; [] para análises antigas ou sem próximos passos.
function nextStepTitles(nextSteps: unknown): string[] {
  if (!Array.isArray(nextSteps)) return [];
  return nextSteps
    .map((step) => (step as { title?: unknown })?.title)
    .filter((t): t is string => typeof t === "string");
}

function ruleIdOf(metadata: unknown): string | null {
  const ruleId = (metadata as { ruleId?: unknown } | null)?.ruleId;
  return typeof ruleId === "string" ? ruleId : null;
}

export async function summarizeProjectHistory(projectId: string, category: string | null) {
  const analyses = await prisma.analysis.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    take: ANALYSES_SUMMARIZED,
    select: {
      createdAt: true,
      nextSteps: true,
      findings: {
        where: category ? { category } : undefined,
        select: { category: true, severity: true, line: true, description: true, source: true, metadata: true },
      },
    },
  });

  const findingsByCategory: Record<string, number> = {};
  const ruleCounts = new Map<string, number>();
  for (const finding of analyses.flatMap((analysis) => analysis.findings)) {
    findingsByCategory[finding.category] = (findingsByCategory[finding.category] ?? 0) + 1;
    const ruleId = finding.source === "STATIC_ANALYSIS" ? ruleIdOf(finding.metadata) : null;
    if (ruleId) ruleCounts.set(ruleId, (ruleCounts.get(ruleId) ?? 0) + 1);
  }

  return {
    analysesSummarized: analyses.length,
    findingsByCategory,
    topLinterRules: [...ruleCounts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_LINTER_RULES)
      .map(([rule, count]) => ({ rule, count })),
    recentAnalyses: analyses.slice(0, ANALYSES_WITH_AI_DETAILS).map((analysis) => ({
      date: analysis.createdAt.toISOString().slice(0, 10),
      findings: analysis.findings
        .filter((finding) => finding.source === "AI")
        .map((finding) => ({
          severity: finding.severity,
          category: finding.category,
          line: finding.line,
          description: truncate(finding.description, DESCRIPTION_MAX_CHARS),
        })),
      nextSteps: nextStepTitles(analysis.nextSteps),
    })),
  };
}
