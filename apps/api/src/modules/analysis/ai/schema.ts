// Zod 4: os helpers do SDK da Anthropic (zodOutputFormat) exigem schemas do Zod 4.
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { Severity } from "@prisma/client";
import { ANALYSIS_CATEGORIES } from "../categories";

export const aiFindingSchema = z.object({
  category: z.enum(ANALYSIS_CATEGORIES),
  severity: z.enum(Severity),
  line: z.number().int().nullable(),
  // Trecho exato da linha apontada; o servidor confere no código (ai/anchor.ts).
  snippet: z.string().nullable(),
  description: z.string(),
  suggestion: z.string().nullable(),
  // Só vale se a IA consultou project_history nesta análise (ai/review-loop.ts).
  recurring: z.boolean(),
});

// Trecho que pode ficar mais curto sem mudar o comportamento; validado em ai/shortenings.ts.
export const aiShorteningSchema = z.object({
  title: z.string(),
  // Por que fica menor e por que o comportamento é o mesmo.
  explanation: z.string(),
  // Trecho exato do código (uma ou mais linhas) e a versão menor.
  before: z.string(),
  after: z.string(),
});

// Próximo passo sugerido (§9.2), em ordem de prioridade; validado em ai/next-steps.ts.
export const aiNextStepSchema = z.object({
  // "melhoria": sobre o código analisado; "funcionalidade": algo novo a construir.
  kind: z.enum(["melhoria", "funcionalidade"]),
  title: z.string(),
  rationale: z.string(),
  effort: z.enum(["pequeno", "medio", "grande"]),
});

export const aiAnalysisResponseSchema = z.object({
  findings: z.array(aiFindingSchema),
  shortenings: z.array(aiShorteningSchema),
  nextSteps: z.array(aiNextStepSchema),
});

export type AiFinding = z.infer<typeof aiFindingSchema>;
export type AiShortening = z.infer<typeof aiShorteningSchema>;
export type AiNextStep = z.infer<typeof aiNextStepSchema>;
export type AiAnalysisResponse = z.infer<typeof aiAnalysisResponseSchema>;

// Enviado como output_config.format: a API garante que a resposta segue o schema.
export const AI_OUTPUT_FORMAT = zodOutputFormat(aiAnalysisResponseSchema);
