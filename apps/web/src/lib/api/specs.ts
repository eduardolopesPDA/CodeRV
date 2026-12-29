import { apiFetch } from "./client";
import type { CreateSpecInput, Spec } from "./types";

export const specsApi = {
  create: (analysisId: string, input: CreateSpecInput) =>
    apiFetch<Spec>(`/analyses/${analysisId}/specs`, {
      method: "POST",
      body: input,
    }),
};
