import { NextFunction, Request, Response } from "express";

// Erros do cliente que chegam aqui vindos do próprio Express e do body-parser (JSON malformado,
// corpo grande demais, origem recusada pelo CORS): antes viravam todos 500.
const CLIENT_ERROR_CODES: Record<number, string> = {
  403: "FORBIDDEN_ORIGIN",
  413: "PAYLOAD_TOO_LARGE",
};

function clientErrorStatus(err: unknown): number | null {
  const status =
    (err as { status?: unknown; statusCode?: unknown } | null)?.status ?? (err as { statusCode?: unknown })?.statusCode;
  return typeof status === "number" && status >= 400 && status < 500 ? status : null;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;
  const status = clientErrorStatus(err);
  if (status) {
    const isInvalidJson = (err as { type?: unknown }).type === "entity.parse.failed";
    return res
      .status(status)
      .json({ error: isInvalidJson ? "INVALID_JSON" : (CLIENT_ERROR_CODES[status] ?? "BAD_REQUEST") });
  }
  console.error(err);
  res.status(500).json({ error: "INTERNAL_SERVER_ERROR" });
}
