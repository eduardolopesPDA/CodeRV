import { apiFetch } from "./client";
import type { Spec, SpecSelection } from "./types";

export const specsApi = {
  create: (analysisId: string, selection: SpecSelection) =>
    apiFetch<Spec>(`/analyses/${analysisId}/specs`, {
      method: "POST",
      body: selection,
    }),
};
