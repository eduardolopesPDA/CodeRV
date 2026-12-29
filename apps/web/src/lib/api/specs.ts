import { apiFetch } from "./client";
import type { CreateSpecInput, ProjectSpec, Spec } from "./types";

export const specsApi = {
  create: (analysisId: string, input: CreateSpecInput) =>
    apiFetch<Spec>(`/analyses/${analysisId}/specs`, {
      method: "POST",
      body: input,
    }),

  listByProject: (projectId: string, signal?: AbortSignal) =>
    apiFetch<ProjectSpec[]>(`/projects/${projectId}/specs`, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    apiFetch<Spec>(`/specs/${id}`, { signal }),

  rename: (id: string, title: string) =>
    apiFetch<Spec>(`/specs/${id}`, { method: "PATCH", body: { title } }),

  remove: (id: string) => apiFetch<void>(`/specs/${id}`, { method: "DELETE" }),
};
