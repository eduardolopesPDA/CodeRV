import { useState } from "react";
import type { Finding, SpecSelection } from "@/lib/api/types";

const EMPTY: SpecSelection = { findingIds: [], shortenings: [], nextSteps: [] };

function toggled<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

/** Estado do modo "Montar spec". `active` falso: nenhuma caixa de seleção aparece. */
export function useSpecSelection(findings: Finding[]) {
  const [active, setActive] = useState(false);
  const [selection, setSelection] = useState<SpecSelection>(EMPTY);

  const count =
    selection.findingIds.length +
    selection.shortenings.length +
    selection.nextSteps.length;

  return {
    active,
    selection,
    count,
    toggleMode: () => setActive((value) => !value),
    toggleFinding: (id: string) =>
      setSelection((previous) => ({
        ...previous,
        findingIds: toggled(previous.findingIds, id),
      })),
    toggleShortening: (index: number) =>
      setSelection((previous) => ({
        ...previous,
        shortenings: toggled(previous.shortenings, index),
      })),
    toggleNextStep: (index: number) =>
      setSelection((previous) => ({
        ...previous,
        nextSteps: toggled(previous.nextSteps, index),
      })),
    // Soma aos já marcados os achados de severidade Alta e Média, mesmo os escondidos por filtro.
    selectHighAndMedium: () =>
      setSelection((previous) => ({
        ...previous,
        findingIds: [
          ...new Set([
            ...previous.findingIds,
            ...findings
              .filter((finding) => finding.severity !== "BAIXA")
              .map((finding) => finding.id),
          ]),
        ],
      })),
    clear: () => setSelection(EMPTY),
  };
}
