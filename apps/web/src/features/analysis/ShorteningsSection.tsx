import { Suspense } from "react";
import { Copy, Scissors } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Surface } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import {
  defineTheme,
  EditorLoading,
  monacoLanguageFor,
} from "@/components/code/CodeEditor";
import { DiffEditor } from "@/components/code/MonacoEditors";
import { plural } from "@/lib/format";
import type { Shortening } from "@/lib/api/types";

const LINE_HEIGHT_PX = 19;
const MAX_DIFF_HEIGHT_PX = 320;

function diffHeight(shortening: Shortening): number {
  const lines = Math.max(
    shortening.before.split("\n").length,
    shortening.after.split("\n").length,
  );
  return Math.min(MAX_DIFF_HEIGHT_PX, lines * LINE_HEIGHT_PX + 24);
}

/** null = encurtações não pedidas: a seção nem aparece. */
export function ShorteningsSection({
  shortenings,
  language,
  selection,
}: {
  shortenings: Shortening[] | null | undefined;
  language: string;
  selection?: { selected: number[]; onToggle: (index: number) => void };
}) {
  if (!shortenings) return null;

  return (
    <section aria-labelledby="encurtacoes" className="space-y-3">
      <div>
        <h2
          id="encurtacoes"
          className="flex items-center gap-2 text-[15px] font-semibold text-ink"
        >
          <Scissors className="h-4 w-4 text-papaya-400" />
          Encurtações
          <span className="text-[11px] font-normal text-subtle">
            {plural(shortenings.length, "sugestão", "sugestões")}
          </span>
        </h2>
        <p className="mt-1 text-[12px] leading-relaxed text-subtle">
          Sugestões para revisar antes de aplicar. O CodeRV confere que o trecho
          existe, que fica menor e, em TypeScript e JavaScript, que não cria
          erro de tipo, mas não tem como provar que o comportamento é o mesmo.
        </p>
      </div>

      {shortenings.length === 0 ? (
        <p className="rounded-card border border-dashed border-line px-4 py-3 text-[13px] text-subtle">
          Nenhuma encurtação sugerida: o código já está enxuto.
        </p>
      ) : (
        <ul className="space-y-3">
          {shortenings.map((shortening, index) => (
            <ShorteningCard
              key={`${shortening.lineStart}-${shortening.title}`}
              shortening={shortening}
              language={language}
              selection={
                selection && {
                  checked: selection.selected.includes(index),
                  onToggle: () => selection.onToggle(index),
                }
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ShorteningCard({
  shortening,
  language,
  selection,
}: {
  shortening: Shortening;
  language: string;
  selection?: { checked: boolean; onToggle: () => void };
}) {
  const toast = useToast();
  const lines =
    shortening.lineStart === shortening.lineEnd
      ? `linha ${shortening.lineStart}`
      : `linhas ${shortening.lineStart}–${shortening.lineEnd}`;

  async function copyAfter() {
    try {
      await navigator.clipboard.writeText(shortening.after);
      toast.success(
        "Trecho copiado",
        `Substitua o trecho original (${lines}).`,
      );
    } catch {
      toast.error(
        "Não consegui copiar",
        "Selecione o trecho no diff e copie manualmente.",
      );
    }
  }

  return (
    <li>
      <Surface className="space-y-3 p-4">
        {selection ? (
          <Checkbox
            className="-ml-2"
            label="Incluir na spec"
            aria-label={`Incluir na spec: encurtação ${shortening.title}`}
            checked={selection.checked}
            onChange={selection.onToggle}
          />
        ) : null}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-ink">
              {shortening.title}
            </h3>
            <span className="mono-chip mt-1.5 inline-block">{lines}</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => void copyAfter()}>
            <Copy className="h-3.5 w-3.5" />
            Copiar versão nova
          </Button>
        </div>

        <p className="text-[13px] leading-relaxed text-muted">
          {shortening.explanation}
        </p>

        <div className="overflow-hidden rounded-field border border-line">
          <div className="grid grid-cols-2 border-b border-line bg-surface/60 px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-subtle">
            <span>Antes</span>
            <span>Depois</span>
          </div>
          <Suspense
            fallback={<EditorLoading height={diffHeight(shortening)} />}
          >
            <DiffEditor
              height={diffHeight(shortening)}
              language={monacoLanguageFor(language)}
              original={shortening.before}
              modified={shortening.after}
              theme="coderv"
              beforeMount={defineTheme}
              loading={<EditorLoading />}
              options={{
                originalAriaLabel: `Antes: ${shortening.title}`,
                modifiedAriaLabel: `Depois: ${shortening.title}`,
                readOnly: true,
                originalEditable: false,
                renderSideBySide: true,
                // O cabeçalho "Antes | Depois" pressupõe lado a lado; sem isto o Monaco troca para a
                // visão em linha quando falta espaço e o cabeçalho fica errado.
                useInlineViewWhenSpaceIsLimited: false,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                renderOverviewRuler: false,
                lineNumbers: "off",
                fontSize: 12,
                wordWrap: "on",
                diffWordWrap: "on",
                automaticLayout: true,
              }}
            />
          </Suspense>
        </div>
      </Surface>
    </li>
  );
}
