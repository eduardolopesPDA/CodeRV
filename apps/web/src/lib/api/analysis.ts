import { apiFetch } from "./client";
import type { Analysis, CreateAnalysisInput } from "./types";

const AI_TIMEOUT_MS = 90_000;

export const analysisApi = {
  create: (projectId: string, input: CreateAnalysisInput, signal?: AbortSignal) =>
    apiFetch<Analysis>(`/projects/${projectId}/analyses`, {
      method: "POST",
      body: input,
      signal,
      timeoutMs: AI_TIMEOUT_MS,
    }),

  get: (id: string, signal?: AbortSignal) =>
    apiFetch<Analysis>(`/analyses/${id}`, { signal, timeoutMs: 30_000 }),

};
