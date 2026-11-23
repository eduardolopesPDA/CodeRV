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
    classification: "tecnico",
    location: finding.location,
    description: finding.description,
    evidence: finding.evidence,
    severity: finding.severity,
    confidence: 100,
    suggestion: null,
    source: "STATIC_ANALYSIS" as const,
    metadata: { ruleId: finding.ruleId },
  }));

  const aiFindingsData = filterDuplicateAiFindings(aiFindings, staticFindings).map((finding) => ({
    category: finding.category,
    classification: finding.classification,
    location: finding.location,
    description: finding.description,
    evidence: finding.evidence,
    severity: finding.severity,
    confidence: finding.confidence,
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

export async function getAnalysisById(analysisId: string) {
  const analysis = await prisma.analysis.findUnique({
    where: { id: analysisId },
    include: { findings: true },
  });
  if (!analysis) return null;
  return withCategoriesWithNoFindings(analysis);
}

export async function getAnalysisWithProject(analysisId: string) {
  return prisma.analysis.findUnique({
    where: { id: analysisId },
    include: { project: true },
  });
}
