export interface DraftState {
  code: string;
  language: string;
  depth: string;
  categories: string[];
  filePath?: string;
  /** Pedir encurtações; rascunhos antigos não têm o campo (vale como sim). */
  shortenings?: boolean;
  /** Pedir próximos passos; idem. */
  nextSteps?: boolean;
  /** Última análise feita na aba Revisão, para o resultado não sumir ao trocar de aba. */
  lastAnalysisId?: string;
}

const draftKey = (projectId: string) => `coderv:draft:${projectId}`;

export function readDraft(projectId: string): DraftState | null {
  try {
    const raw = window.localStorage.getItem(draftKey(projectId));
    return raw ? (JSON.parse(raw) as DraftState) : null;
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
