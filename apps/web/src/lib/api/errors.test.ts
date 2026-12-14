import { describe, expect, it } from "vitest";
import { ApiError } from "./client";
import { getApiErrorMessage, getFieldError, isAiError } from "./errors";

describe("getApiErrorMessage", () => {
  it("traduz códigos conhecidos da API", () => {
    expect(
      getApiErrorMessage(new ApiError(400, { error: "PROJECT_FILES_LIMIT" })),
    ).toContain("até 5 arquivos");
    expect(
      getApiErrorMessage(new ApiError(429, { error: "AI_GLOBAL_LIMIT" })),
    ).toContain("limite de análises desta hora");
  });

  it("usa a primeira mensagem de campo quando não há código", () => {
    const error = new ApiError(400, {
      error: {
        fieldErrors: {
          content: ["Cada arquivo pode ter até 15.000 caracteres."],
        },
      },
    });
    expect(getApiErrorMessage(error)).toBe(
      "Cada arquivo pode ter até 15.000 caracteres.",
    );
    expect(getFieldError(error, "content")).toBe(
      "Cada arquivo pode ter até 15.000 caracteres.",
    );
    expect(getFieldError(error, "path")).toBeUndefined();
  });

  it("erro 5xx sem código vira a mensagem genérica do servidor", () => {
    expect(getApiErrorMessage(new ApiError(502, null))).toBe(
      "Algo deu errado do nosso lado. Tente novamente.",
    );
  });

  it("timeout e falha de rede têm mensagens próprias", () => {
    expect(getApiErrorMessage(new DOMException("x", "AbortError"))).toContain(
      "demorou demais",
    );
    expect(getApiErrorMessage(new TypeError("Failed to fetch"))).toContain(
      "Verifique sua conexão",
    );
  });

  it("erro desconhecido usa o fallback informado", () => {
    expect(getApiErrorMessage(new Error("?"), "Falhou.")).toBe("Falhou.");
  });
});

describe("isAiError", () => {
  it("reconhece só os erros do provedor de IA", () => {
    expect(isAiError(new ApiError(504, { error: "AI_TIMEOUT" }))).toBe(true);
    expect(isAiError(new ApiError(404, { error: "NOT_FOUND" }))).toBe(false);
  });
});
