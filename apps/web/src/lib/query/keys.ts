export const queryKeys = {
  me: ["auth", "me"] as const,
  projects: ["projects"] as const,
  project: (projectId: string) => ["projects", projectId] as const,
  analysis: (analysisId: string) => ["analyses", analysisId] as const,
};
