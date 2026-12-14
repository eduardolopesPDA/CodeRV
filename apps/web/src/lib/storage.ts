import type { AnalysisCategory, Depth } from "./api/types";

/** Rascunho da aba Revisão, já normalizado (ver loadDraft em AnalysisPage). */
export interface DraftState {
  code: string;
  language: string;
  depth: Depth;
  categories: AnalysisCategory[];
  filePath: string;
  shortenings: boolean;
  nextSteps: boolean;
  /** Última análise feita na aba Revisão, para o resultado não sumir ao trocar de aba. */
  lastAnalysisId?: string;
}

/**
 * Como está no localStorage: rascunhos antigos não têm alguns campos (encurtações e próximos
 * passos vieram depois) e o conteúdo pode ter sido editado à mão. Não confiar nos tipos.
 */
export type StoredDraft = Partial<Record<keyof DraftState, unknown>>;

const draftKey = (projectId: string) => `coderv:draft:${projectId}`;

export function readDraft(projectId: string): StoredDraft | null {
  try {
    const raw = window.localStorage.getItem(draftKey(projectId));
    return raw ? (JSON.parse(raw) as StoredDraft) : null;
  } catch {
    return null;
  }
}

export function writeDraft(projectId: string, draft: DraftState): void {
  try {
    window.localStorage.setItem(draftKey(projectId), JSON.stringify(draft));
  } catch {
    /* quota ou modo privado — degrada silenciosamente */
  }
}

export function clearDraft(projectId: string): void {
  try {
    window.localStorage.removeItem(draftKey(projectId));
  } catch {
    /* noop */
  }
}
