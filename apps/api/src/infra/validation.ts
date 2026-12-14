import type { Response } from "express";
import { z } from "zod";

/**
 * Valida o corpo com o schema. Se falhar, já responde 400 com os erros por campo
 * (`{ error: { formErrors, fieldErrors } }`, o formato que o front lê) e devolve null.
 */
export function parseBody<T extends z.ZodType>(schema: T, body: unknown, res: Response): z.infer<T> | null {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  res.status(400).json({ error: z.flattenError(parsed.error) });
  return null;
}
