import { FILES_MAX_COUNT, FILES_MAX_TOTAL_CHARS } from "@/lib/limits";
import { ApiError } from "./client";

const CODE_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "Sua sessão expirou. Entre novamente.",
  INVALID_CREDENTIALS: "E-mail ou senha incorretos.",
  EMAIL_IN_USE: "Este e-mail já está cadastrado.",
  REGISTRATION_CLOSED:
    "O cadastro está fechado. Peça acesso à equipe do CodeRV.",
  TOO_MANY_LOGIN_ATTEMPTS:
    "Muitas tentativas de login. Espere 15 minutos e tente de novo.",
  TOO_MANY_REGISTRATIONS:
    "Muitos cadastros a partir desta rede. Tente de novo mais tarde.",
  NOT_FOUND: "Não encontramos o que você procura.",
  AI_TIMEOUT: "A IA demorou mais que o esperado. Tente novamente.",
  AI_PROVIDER_RATE_LIMITED: "O provedor de IA está sobrecarregado agora.",
  AI_NOT_CONFIGURED: "A IA não está configurada neste ambiente.",
  AI_REFUSED: "A IA não conseguiu revisar este código. Tente outro trecho.",
  AI_TRUNCATED: "A resposta da IA ficou longa demais. Tente um trecho menor.",
  AI_PROVIDER_UNAVAILABLE:
    "O provedor de IA está instável agora. Tente de novo em instantes.",
  PROJECT_FILES_LIMIT: `Limite de arquivos-chave atingido: até ${FILES_MAX_COUNT} arquivos e ${FILES_MAX_TOTAL_CHARS / 1000} mil caracteres somados.`,
  AI_GLOBAL_LIMIT:
    "O CodeRV atingiu o limite de análises desta hora. Tente mais tarde.",
  TOO_MANY_AI_REQUESTS:
    "Você atingiu o limite de análises com IA neste período.",
  INVALID_SPEC_ITEMS:
    "Algum item marcado não existe mais nesta revisão. Recarregue a página.",
  SPEC_LIMIT: "Esta revisão já atingiu o limite de 20 specs.",
  PAYLOAD_TOO_LARGE: "O conteúdo enviado é grande demais.",
  INVALID_JSON: "A requisição chegou corrompida. Tente novamente.",
  INTERNAL_SERVER_ERROR: "Algo deu errado do nosso lado. Tente novamente.",
};

const FALLBACK = "Algo deu errado. Tente novamente.";

export function getApiErrorMessage(
  error: unknown,
  fallback: string = FALLBACK,
): string {
  if (error instanceof ApiError) {
    if (error.code && CODE_MESSAGES[error.code]) {
      return CODE_MESSAGES[error.code];
    }
    const fieldError = Object.values(error.fieldErrors)[0]?.[0];
    if (fieldError) return fieldError;
    if (error.status >= 500) return CODE_MESSAGES.INTERNAL_SERVER_ERROR;
  }
  if (error instanceof DOMException && error.name === "AbortError") {
    return "A requisição demorou demais e foi cancelada.";
  }
  if (error instanceof TypeError) {
    return "Não conseguiu falar com o servidor. Verifique sua conexão.";
  }
  return fallback;
}

export function getFieldError(
  error: unknown,
  field: string,
): string | undefined {
  if (error instanceof ApiError) {
    return error.fieldErrors[field]?.[0];
  }
  return undefined;
}
