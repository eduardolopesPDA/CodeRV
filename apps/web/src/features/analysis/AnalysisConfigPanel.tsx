import { useEffect, useState } from "react";
import { Info, Play, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Surface } from "@/components/ui/Surface";
import { formatChars } from "@/lib/format";
import {
  AI_CALLS_PER_WINDOW,
  AI_WINDOW_MINUTES,
  MAX_CODE_LENGTH,
} from "@/lib/limits";
import {
  ANALYSIS_CATEGORIES,
  DEPTHS,
  type AnalysisCategory,
  type Depth,
} from "@/lib/api/types";
import {
  CATEGORY_HINTS,
  CATEGORY_LABELS,
  DEPTH_DESCRIPTIONS,
  DEPTH_LABELS,
  AI_PROVIDER_NAME,
  LANGUAGES,
} from "@/lib/labels";

interface AnalysisConfigPanelProps {
  language: string;
  onLanguageChange: (value: string) => void;
  depth: Depth;
  onDepthChange: (value: Depth) => void;
  categories: AnalysisCategory[];
  onCategoriesChange: (value: AnalysisCategory[]) => void;
  shortenings: boolean;
  onShorteningsChange: (value: boolean) => void;
  nextSteps: boolean;
  onNextStepsChange: (value: boolean) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  /** Quando a análise em andamento começou (ms), para mostrar o tempo decorrido. */
  analyzingSince?: number;
  /** Erro da última tentativa, mostrado no painel além do toast. */
  error?: string | null;
  codeLength: number;
}

export function AnalysisConfigPanel({
  language,
  onLanguageChange,
  depth,
  onDepthChange,
  categories,
  onCategoriesChange,
  shortenings,
  onShorteningsChange,
  nextSteps,
  onNextStepsChange,
  onAnalyze,
  isAnalyzing,
  analyzingSince,
  error,
  codeLength,
}: AnalysisConfigPanelProps) {
  const elapsed = useElapsedSeconds(isAnalyzing ? analyzingSince : undefined);
  const overLimit = codeLength > MAX_CODE_LENGTH;
  // Sem categoria a API recusa a análise; bloquear aqui evita o erro e explica o porquê.
  const noCategory = categories.length === 0;
  const blocked = overLimit || codeLength === 0 || noCategory;
  const blockReasonId = noCategory
    ? "motivo-sem-categoria"
    : overLimit
      ? "motivo-limite"
      : undefined;

  function toggleCategory(category: AnalysisCategory) {
    onCategoriesChange(
      categories.includes(category)
        ? categories.filter((item) => item !== category)
        : [...categories, category],
    );
  }

  return (
    <Surface className="space-y-5 p-5">
      <div>
        <h2 className="text-[13px] font-semibold text-ink">
          Configuração da análise
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-subtle">
          JavaScript e Python também passam por linter.
        </p>
      </div>

      <Field label="Linguagem">
        {({ id }) => (
          <Select
            id={id}
            value={language}
            onChange={(event) => onLanguageChange(event.target.value)}
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <div className="space-y-2">
        <p className="text-[13px] font-medium text-muted">Profundidade</p>
        <SegmentedControl<Depth>
          ariaLabel="Profundidade da análise"
          value={depth}
          onChange={onDepthChange}
          options={DEPTHS.map((item) => ({
            value: item,
            label: DEPTH_LABELS[item],
            title: DEPTH_DESCRIPTIONS[item],
          }))}
        />
        <p className="text-[11px] leading-relaxed text-subtle">
          {DEPTH_DESCRIPTIONS[depth]}
        </p>
      </div>

      <fieldset className="space-y-1">
        <legend className="mb-1 text-[13px] font-medium text-muted">
          Categorias
        </legend>
        {ANALYSIS_CATEGORIES.map((category) => (
          <Checkbox
            key={category}
            label={CATEGORY_LABELS[category]}
            description={CATEGORY_HINTS[category]}
            checked={categories.includes(category)}
            onChange={() => toggleCategory(category)}
          />
        ))}
      </fieldset>

      <fieldset className="space-y-1">
        <legend className="mb-1 text-[13px] font-medium text-muted">
          Sugestões
        </legend>
        <Checkbox
          label="Sugerir encurtações"
          description="Trechos que podem ficar mais curtos sem mudar o comportamento."
          checked={shortenings}
          onChange={(event) => onShorteningsChange(event.target.checked)}
        />
        <Checkbox
          label="Sugerir próximos passos"
          description="Melhorias para o código e funcionalidades para construir em seguida."
          checked={nextSteps}
          onChange={(event) => onNextStepsChange(event.target.checked)}
        />
      </fieldset>

      <div className="space-y-3 border-t border-line pt-4">
        <p className="flex items-start gap-2 text-[11px] leading-relaxed text-subtle">
          <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-papaya-400" />
          Análises com IA têm um limite de {AI_CALLS_PER_WINDOW} chamadas a cada{" "}
          {AI_WINDOW_MINUTES} minutos.
        </p>
        <p className="flex items-start gap-2 text-[11px] leading-relaxed text-subtle">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-subtle" />O código é
          enviado à API da {AI_PROVIDER_NAME} para a análise.
        </p>

        {noCategory ? (
          <p
            id="motivo-sem-categoria"
            className="text-[11px] font-medium text-sev-alta"
          >
            Escolha pelo menos uma categoria para analisar.
          </p>
        ) : null}

        {overLimit ? (
          <p
            id="motivo-limite"
            className="text-[11px] font-medium text-sev-alta"
          >
            Código acima do limite de {formatChars(MAX_CODE_LENGTH)}.
          </p>
        ) : (
          <p className="font-mono text-[11px] text-subtle">
            {formatChars(codeLength)} · limite {formatChars(MAX_CODE_LENGTH)}
          </p>
        )}

        {error && !isAnalyzing ? (
          <p
            role="alert"
            className="rounded-field border border-sev-alta-line bg-sev-alta-soft px-3 py-2 text-[12px] leading-relaxed text-sev-alta"
          >
            {error}
          </p>
        ) : null}

        <Button
          size="lg"
          className="w-full"
          loading={isAnalyzing}
          disabled={blocked}
          aria-describedby={blockReasonId}
          onClick={onAnalyze}
        >
          {!isAnalyzing ? <Play className="h-4 w-4" /> : null}
          {isAnalyzing ? "Analisando..." : "Analisar código"}
        </Button>

        {/* Anunciado uma vez ao começar; o contador fica fora da região viva para não ser lido a
            cada segundo. Ao terminar, o toast avisa e o foco vai para "Resultados". */}
        <p className="text-center text-[11px] text-subtle">
          <span role="status">
            {isAnalyzing ? "Analisando. Pode levar até 1 minuto e meio." : ""}
          </span>
          {isAnalyzing && elapsed !== null ? (
            <span aria-hidden> {elapsed} s</span>
          ) : null}
        </p>
      </div>
    </Surface>
  );
}

/** Segundos desde `since`, atualizados a cada segundo; null sem `since`. */
function useElapsedSeconds(since: number | undefined): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (since === undefined) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [since]);
  return since === undefined
    ? null
    : Math.max(0, Math.round((now - since) / 1000));
}
