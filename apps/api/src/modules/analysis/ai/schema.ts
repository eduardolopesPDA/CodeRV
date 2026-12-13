// zod/v4: os helpers do SDK da Anthropic (zodOutputFormat) exigem schemas do Zod 4.
import { z } from "zod/v4";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

export const aiFindingSchema = z.object({
  category: z.enum(["bugs", "seguranca", "performance", "legibilidade", "boas_praticas"]),
  severity: z.enum(["BAIXA", "MEDIA", "ALTA"]),
  line: z.number().int().nullable(),
  // Trecho exato da linha apontada; o servidor confere no código (ai/anchor.ts).
  snippet: z.string().nullable(),
  description: z.string(),
  suggestion: z.string().nullable(),
  // Só vale se a IA consultou project_history nesta análise (ai/review-loop.ts).
  recurring: z.boolean(),
});

export const aiAnalysisResponseSchema = z.object({
  findings: z.array(aiFindingSchema),
});

export type AiFinding = z.infer<typeof aiFindingSchema>;

// Enviado como output_config.format: a API garante que a resposta segue o schema.
export const AI_OUTPUT_FORMAT = zodOutputFormat(aiAnalysisResponseSchema);
