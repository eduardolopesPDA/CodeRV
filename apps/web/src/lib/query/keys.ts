export const queryKeys = {
  me: ["auth", "me"] as const,
  projects: ["projects"] as const,
  project: (projectId: string) => ["projects", projectId] as const,
  analyses: (projectId: string) => ["projects", projectId, "analyses"] as const,
  projectFiles: (projectId: string) =>
    ["projects", projectId, "files"] as const,
  analysis: (analysisId: string) => ["analyses", analysisId] as const,
};
