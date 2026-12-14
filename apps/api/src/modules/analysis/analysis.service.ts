import type { Depth, Severity } from "@prisma/client";
import { prisma } from "../../infra/prisma/client";
import { AiAnalysisResult, runAiAnalysis } from "./ai/ai-analyzer";
import type { ProjectContext } from "./ai/prompt";
import type { ToolContext } from "./ai/tools";
import { getAnalyzerForLanguage } from "./analyzers";
import type { StaticFinding } from "./analyzers/analyzer.interface";
import { filterDuplicateAiFindings } from "./dedupe-ai-findings";

export interface ReviewFinding {
  category: string;
  severity: Severity;
  line: number | null;
  description: string;
  suggestion?: string | null;
  source: "STATIC_ANALYSIS" | "AI";
  metadata?: { ruleId?: string; snippet?: string | null; lineCorrected?: boolean; recurring?: boolean };
}

export interface CreateAnalysisInput {
  code: string;
  language: string;
  depth: Depth;
  categories: string[];
  projectContext?: ProjectContext;
  history?: ToolContext["history"];
  // Pedir encurtações à IA (padrão: sim).
  shortenings?: boolean;
  // Pedir próximos passos à IA (padrão: sim).
  nextSteps?: boolean;
}

// Pipeline de revisão sem persistência (linter + IA + deduplicação).
// Usado por createAnalysis e pelo eval (apps/api/eval), para que ambos rodem o mesmo código.
export async function reviewCode(
  input: CreateAnalysisInput
): Promise<{ findings: ReviewFinding[]; ai: AiAnalysisResult; durationMs: number }> {
  const startedAt = Date.now();
  const analyzer = getAnalyzerForLanguage(input.language);
  let staticFindings: StaticFinding[] = [];
  if (analyzer) {
    try {
      staticFindings = await analyzer.analyze(input.code);
    } catch (err) {
      console.error(`Analisador estático para "${input.language}" falhou, prosseguindo sem findings estáticos:`, err);
      staticFindings = [];
    }
  }

  // Só as categorias que o usuário marcou: antes, quem pedia só "Segurança" recebia também os
  // achados de estilo do linter. A IA já recebe a lista de categorias no prompt; o filtro dos
  // achados dela é só uma garantia.
  const requested = new Set(input.categories);
  staticFindings = staticFindings.filter((finding) => requested.has(finding.category));

  const ai = await runAiAnalysis({ ...input, staticFindings });

  const staticFindingsData = staticFindings.map((finding) => ({
    category: finding.category,
    severity: finding.severity,
    line: finding.line,
    description: finding.description,
    source: "STATIC_ANALYSIS" as const,
    metadata: { ruleId: finding.ruleId },
  }));

  const aiFindingsData = filterDuplicateAiFindings(
    ai.findings.filter((finding) => requested.has(finding.category)),
    staticFindings
  ).map((finding) => ({
    category: finding.category,
    severity: finding.severity,
    line: finding.line,
    description: finding.description,
    suggestion: finding.suggestion ?? null,
    source: "AI" as const,
    metadata: { snippet: finding.snippet, lineCorrected: finding.lineCorrected, recurring: finding.recurring },
  }));

  return { findings: [...staticFindingsData, ...aiFindingsData], ai, durationMs: Date.now() - startedAt };
}

async function loadProject(projectId: string): Promise<Pick<CreateAnalysisInput, "projectContext" | "history">> {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: {
      context: true,
      files: { select: { path: true, content: true }, orderBy: { createdAt: "asc" } },
      _count: { select: { analyses: true } },
    },
  });
  return {
    projectContext: { description: project.context, files: project.files },
    history: { projectId, previousAnalyses: project._count.analyses },
  };
}

// A rota já conferiu que o projeto é do usuário antes de chamar.
export async function createAnalysis(projectId: string, input: CreateAnalysisInput) {
  const review = await reviewCode({ ...input, ...(await loadProject(projectId)) });

  const analysis = await prisma.analysis.create({
    data: {
      projectId,
      code: input.code,
      language: input.language,
      depth: input.depth,
      categories: input.categories,
      durationMs: review.durationMs,
      aiUsage: {
        model: review.ai.model,
        inputTokens: review.ai.usage.input_tokens,
        outputTokens: review.ai.usage.output_tokens,
        cacheReadTokens: review.ai.usage.cache_read_input_tokens,
        cacheWriteTokens: review.ai.usage.cache_creation_input_tokens,
        costUsd: review.ai.costUsd,
        rounds: review.ai.rounds,
        toolCalls: review.ai.toolCalls,
      },
      // Sem o campo, fica null: o usuário não pediu encurtações.
      ...(input.shortenings === false
        ? {}
        : {
            shortenings: review.ai.shortenings.map(({ title, explanation, before, after, lineStart, lineEnd }) => ({
              title,
              explanation,
              before,
              after,
              lineStart,
              lineEnd,
            })),
          }),
      // Idem: null quando o usuário não pediu próximos passos.
      ...(input.nextSteps === false
        ? {}
        : {
            nextSteps: review.ai.nextSteps.map(({ kind, title, rationale, effort }) => ({
              kind,
              title,
              rationale,
              effort,
            })),
          }),
      findings: {
        create: review.findings,
      },
    },
    include: { findings: true },
  });

  return withCategoriesWithNoFindings(analysis);
}

function withCategoriesWithNoFindings<T extends { categories: string[]; findings: { category: string }[] }>(
  analysis: T
) {
  const categoriesWithFindings = new Set(analysis.findings.map((finding) => finding.category));
  const categoriesWithNoFindings = analysis.categories.filter((category) => !categoriesWithFindings.has(category));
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
      durationMs: true,
      aiUsage: true,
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
