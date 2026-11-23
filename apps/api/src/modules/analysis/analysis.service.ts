import { prisma } from "../../infra/prisma/client";
import { runAiAnalysis, LlmCaller } from "./ai/ai-analyzer";
import { getAnalyzerForLanguage } from "./analyzers";
import type { StaticFinding } from "./analyzers/analyzer.interface";
import { filterDuplicateAiFindings } from "./dedupe-ai-findings";

export interface CreateAnalysisInput {
  code: string;
  language: string;
  depth: "RAPIDA" | "PADRAO" | "DETALHADA";
  categories: string[];
}

export async function createAnalysis(
  projectId: string,
  input: CreateAnalysisInput,
  callLLM?: LlmCaller
) {
  const analyzer = getAnalyzerForLanguage(input.language);
  let staticFindings: StaticFinding[] = [];
  if (analyzer) {
    try {
      staticFindings = await analyzer.analyze(input.code);
    } catch (err) {
      console.error(
        `Analisador estático para "${input.language}" falhou, prosseguindo sem findings estáticos:`,
        err
      );
      staticFindings = [];
    }
  }

  const aiFindings = await runAiAnalysis({ ...input, staticFindings }, callLLM);

  const staticFindingsData = staticFindings.map((finding) => ({
    category: finding.category,
    severity: finding.severity,
    line: finding.line,
    description: finding.description,
    source: "STATIC_ANALYSIS" as const,
    metadata: { ruleId: finding.ruleId },
  }));

  const aiFindingsData = filterDuplicateAiFindings(aiFindings, staticFindings).map((finding) => ({
    category: finding.category,
    severity: finding.severity,
    line: finding.line,
    description: finding.description,
    suggestion: finding.suggestion ?? null,
    source: "AI" as const,
  }));

  const analysis = await prisma.analysis.create({
    data: {
      projectId,
      code: input.code,
      language: input.language,
      depth: input.depth,
      categories: input.categories,
      findings: {
        create: [...staticFindingsData, ...aiFindingsData],
      },
    },
    include: { findings: true },
  });

  return withCategoriesWithNoFindings(analysis);
}

function withCategoriesWithNoFindings<
  T extends { categories: string[]; findings: { category: string }[] }
>(analysis: T) {
  const categoriesWithFindings = new Set(analysis.findings.map((finding) => finding.category));
  const categoriesWithNoFindings = analysis.categories.filter(
    (category) => !categoriesWithFindings.has(category)
  );
  return { ...analysis, categoriesWithNoFindings };
}

// Resumo para o histórico: sem o código e sem o texto dos achados, só a
// contagem por severidade.
export async function listProjectAnalyses(projectId: string) {
  const analyses = await prisma.analysis.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      language: true,
      depth: true,
      createdAt: true,
      findings: { select: { severity: true } },
    },
  });

  return analyses.map(({ findings, ...analysis }) => {
    const severityCounts = { ALTA: 0, MEDIA: 0, BAIXA: 0 };
    for (const finding of findings) severityCounts[finding.severity] += 1;
    return { ...analysis, severityCounts };
  });
}

export async function getUserAnalysis(analysisId: string, userId: string) {
  const analysis = await prisma.analysis.findFirst({
    where: { id: analysisId, project: { userId } },
    include: { findings: true },
  });
  if (!analysis) return null;
  return withCategoriesWithNoFindings(analysis);
}
