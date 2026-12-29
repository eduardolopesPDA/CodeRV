// Limites que a API aplica, repetidos aqui para o front avisar antes de enviar (não há pacote
// compartilhado entre os apps). Fonte de verdade:
// - código e cota de IA: apps/api/src/modules/analysis/limits.ts
// - nome, descrição, contexto e arquivos-chave: apps/api/src/modules/projects/projects.service.ts
export const MAX_CODE_LENGTH = 50_000;

export const PROJECT_NAME_MAX_CHARS = 100;
export const PROJECT_DESCRIPTION_MAX_CHARS = 500;
export const SPEC_TITLE_MAX_CHARS = 100;
export const AI_CALLS_PER_WINDOW = 15;
export const AI_WINDOW_MINUTES = 15;

export const CONTEXT_MAX_CHARS = 4_000;
export const FILE_MAX_CHARS = 15_000;
export const FILES_MAX_COUNT = 5;
export const FILES_MAX_TOTAL_CHARS = 40_000;
