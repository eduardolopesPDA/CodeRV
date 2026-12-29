import { ListChecks } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/Badge";
import { Checkbox } from "@/components/ui/Checkbox";
import { Surface } from "@/components/ui/Surface";
import { plural } from "@/lib/format";
import { NEXT_STEP_EFFORT_LABELS } from "@/lib/labels";
import type { NextStep, NextStepKind } from "@/lib/api/types";

const GROUPS: { kind: NextStepKind; title: string }[] = [
  { kind: "melhoria", title: "Melhorias" },
  { kind: "funcionalidade", title: "Funcionalidades" },
];

/** null = próximos passos não pedidos: a seção nem aparece. */
export function NextStepsSection({
  nextSteps,
  projectId,
  selection,
}: {
  nextSteps: NextStep[] | null | undefined;
  projectId: string;
  selection?: { selected: number[]; onToggle: (index: number) => void };
}) {
  if (!nextSteps) return null;

  return (
    <section aria-labelledby="proximos-passos" className="space-y-3">
      <div>
        <h2
          id="proximos-passos"
          className="flex items-center gap-2 text-[15px] font-semibold text-ink"
        >
          <ListChecks className="h-4 w-4 text-papaya-400" />
          Próximos passos
          <span className="text-[11px] font-normal text-subtle">
            {plural(nextSteps.length, "sugestão", "sugestões")}
          </span>
        </h2>
        <p className="mt-1 text-[12px] leading-relaxed text-subtle">
          O que fazer depois de corrigir os achados, em ordem de prioridade.
        </p>
      </div>

      {nextSteps.length === 0 ? (
        <p className="rounded-card border border-dashed border-line px-4 py-3 text-[13px] text-subtle">
          Nenhum próximo passo sugerido para este código.
        </p>
      ) : (
        GROUPS.map(({ kind, title }) => {
          const steps = nextSteps.filter((step) => step.kind === kind);
          if (steps.length === 0) return null;
          return (
            <Surface key={kind} className="space-y-3 p-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                {title}
              </h3>
              <ol className="space-y-3">
                {steps.map((step, index) => (
                  <li key={step.title} className="flex gap-3">
                    <span className="mono-chip h-fit">{index + 1}</span>
                    <div className="min-w-0 space-y-1">
                      {selection ? (
                        <Checkbox
                          className="-ml-2"
                          label="Incluir na spec"
                          aria-label={`Incluir na spec: ${step.title}`}
                          // A posição é a da lista salva, não a do grupo na tela.
                          checked={selection.selected.includes(
                            nextSteps.indexOf(step),
                          )}
                          onChange={() =>
                            selection.onToggle(nextSteps.indexOf(step))
                          }
                        />
                      ) : null}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-semibold text-ink">
                          {step.title}
                        </span>
                        <Badge tone="neutral">
                          {NEXT_STEP_EFFORT_LABELS[step.effort]}
                        </Badge>
                      </div>
                      <p className="text-[13px] leading-relaxed text-muted">
                        {step.rationale}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              {kind === "funcionalidade" ? (
                <p className="border-t border-line pt-3 text-[11px] leading-relaxed text-subtle">
                  As funcionalidades usam a descrição e os arquivos-chave da aba{" "}
                  <Link
                    to={`/projects/${projectId}/contexto`}
                    className="text-papaya-300 underline-offset-2 hover:underline"
                  >
                    Contexto
                  </Link>
                  . Sem contexto, se baseiam só no trecho analisado.
                </p>
              ) : null}
            </Surface>
          );
        })
      )}
    </section>
  );
}
