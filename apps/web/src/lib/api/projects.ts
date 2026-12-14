import { apiFetch } from "./client";
import type { Project, ProjectFile, ProjectInput, ProjectPatch } from "./types";

export const projectsApi = {
  list: (signal?: AbortSignal) => apiFetch<Project[]>("/projects", { signal }),

  get: (id: string, signal?: AbortSignal) =>
    apiFetch<Project>(`/projects/${id}`, { signal }),

  create: (input: ProjectInput) =>
    apiFetch<Project>("/projects", { method: "POST", body: input }),

  update: (id: string, input: ProjectPatch) =>
    apiFetch<Project>(`/projects/${id}`, { method: "PATCH", body: input }),

  listFiles: (id: string, signal?: AbortSignal) =>
    apiFetch<ProjectFile[]>(`/projects/${id}/files`, { signal }),

  /** Cria o arquivo ou substitui o conteúdo de um caminho que já existe. */
  saveFile: (id: string, file: Pick<ProjectFile, "path" | "content">) =>
    apiFetch<ProjectFile>(`/projects/${id}/files`, {
      method: "PUT",
      body: file,
    }),

  deleteFile: (id: string, fileId: string) =>
    apiFetch<void>(`/projects/${id}/files/${fileId}`, { method: "DELETE" }),
};
