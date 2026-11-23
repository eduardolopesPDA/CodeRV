import { z } from "zod";

const nullableString = z
  .string()
  .nullable()
  .optional()
  .transform((v) => v ?? undefined);

export const aiFindingSchema = z.object({
  category: z.enum(["bugs", "seguranca", "performance", "legibilidade", "boas_praticas"]),
  severity: z.enum(["BAIXA", "MEDIA", "ALTA"]),
  // Linha inválida (0 ou negativa) vira "arquivo todo" em vez de derrubar a análise.
  line: z
    .number()
    .int()
    .nullable()
    .transform((line) => (line !== null && line > 0 ? line : null)),
  description: z.string(),
  suggestion: nullableString,
});

export const aiAnalysisResponseSchema = z.object({
  findings: z.array(aiFindingSchema),
});

export type AiFinding = z.infer<typeof aiFindingSchema>;
export type AiAnalysisResponse = z.infer<typeof aiAnalysisResponseSchema>;

// Espelha aiFindingSchema em JSON Schema para o modo "strict" de structured
// outputs do Groq, que exige todo campo opcional presente porém nullable.
export const AI_ANALYSIS_JSON_SCHEMA = {
  name: "code_review_findings",
  strict: true,
  schema: {
    type: "object",
    properties: {
      findings: {
        type: "array",
        items: {
          type: "object",
          properties: {
            category: {
              type: "string",
              enum: ["bugs", "seguranca", "performance", "legibilidade", "boas_praticas"],
            },
            severity: { type: "string", enum: ["BAIXA", "MEDIA", "ALTA"] },
            line: { type: ["integer", "null"] },
            description: { type: "string" },
            suggestion: { type: ["string", "null"] },
          },
          required: ["category", "severity", "line", "description", "suggestion"],
          additionalProperties: false,
        },
      },
    },
    required: ["findings"],
    additionalProperties: false,
  },
} as const;
