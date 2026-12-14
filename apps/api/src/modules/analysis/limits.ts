// Limites da análise, num lugar só da API. O front repete os valores em
// apps/web/src/lib/limits.ts (não há pacote compartilhado): mudou aqui, mude lá.

/** Caracteres de código por análise (rota e ferramenta type_check). */
export const MAX_CODE_LENGTH = 50_000;

/** Análises com IA por usuário em cada janela. */
export const AI_CALLS_PER_WINDOW = 15;
export const AI_WINDOW_MINUTES = 15;
