import { useEffect, useRef, useState } from "react";
import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { FileCode2, Eraser, Sparkles } from "lucide-react";
import { CodeEditor } from "@/components/code/CodeEditor";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { analysisApi } from "@/lib/api/analysis";
import { getApiErrorMessage } from "@/lib/api/errors";
import { queryKeys } from "@/lib/query/keys";
import { formatChars } from "@/lib/format";
import { LANGUAGES, languageLabel } from "@/lib/labels";
import { ANALYSIS_CATEGORIES, DEPTHS, type Depth } from "@/lib/api/types";
import {
  clearDraft,
  readDraft,
  writeDraft,
  type DraftState,
} from "@/lib/storage";
import { useProject } from "@/features/projects/ProjectLayout";
import { AnalysisConfigPanel } from "./AnalysisConfigPanel";
import { AnalysisResults } from "./AnalysisResults";

const EXTENSION_LANGUAGES: Record<string, string> = {
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  java: "java",
  go: "go",
  rs: "rust",
  php: "php",
  cs: "csharp",
};

const EXAMPLE_CODE = `// Cole aqui o código que você quer revisar.

function calcularTotal(pedidos) {
  var total = 0;
  for (var i = 0; i <= pedidos.length; i++) {
    total += pedidos[i].valor;
  }
  console.log("total:", total);
  return total;
}
`;

// O único lugar que lida com rascunho antigo ou inválido: daqui para frente os tipos valem.
function loadDraft(projectId: string): DraftState {
  const saved = readDraft(projectId) ?? {};
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const language = LANGUAGES.some((lang) => lang.value === saved.language)
    ? (saved.language as string)
    : LANGUAGES[0].value;
  const depth = DEPTHS.includes(saved.depth as Depth)
    ? (saved.depth as Depth)
    : "PADRAO";
  const categories = Array.isArray(saved.categories)
    ? ANALYSIS_CATEGORIES.filter((category) =>
        (saved.categories as unknown[]).includes(category),
      )
    : [];

  return {
    code: text(saved.code),
    language,
    depth,
    categories: categories.length > 0 ? categories : [...ANALYSIS_CATEGORIES],
    filePath: text(saved.filePath),
    shortenings: saved.shortenings !== false,
    nextSteps: saved.nextSteps !== false,
    lastAnalysisId:
      typeof saved.lastAnalysisId === "string"
        ? saved.lastAnalysisId
        : undefined,
  };
}

export function AnalysisPage() {
  const { project } = useProject();
  const queryClient = useQueryClient();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<DraftState>(() => loadDraft(project.id));
  const [confirmClear, setConfirmClear] = useState(false);

  function patchDraft(patch: Partial<DraftState>) {
    setDraft((previous) => {
      const next = { ...previous, ...patch };
      writeDraft(project.id, next);
      return next;
    });
  }

  // Liga a análise ao projeto: se a pessoa trocar de aba no meio, ao voltar a página ainda sabe
  // que há uma análise em andamento (e desde quando).
  const mutationKey = ["createAnalysis", project.id];
  const pendingSince = useMutationState({
    filters: { mutationKey, status: "pending" },
    select: (mutation) => mutation.state.submittedAt,
  })[0];
  const focusResultsRef = useRef(false);

  const createMutation = useMutation({
    mutationKey,
    mutationFn: () =>
      analysisApi.create(project.id, {
        code: draft.code,
        language: draft.language,
        depth: draft.depth,
        categories: draft.categories,
        shortenings: draft.shortenings,
        nextSteps: draft.nextSteps,
      }),
    // Callbacks do useMutation rodam mesmo se a página já tiver sido desmontada (troca de aba):
    // a última análise vai direto para o rascunho salvo, e não só para o estado da página.
    onSuccess: (analysis) => {
      queryClient.setQueryData(queryKeys.analysis(analysis.id), analysis);
      writeDraft(project.id, {
        ...loadDraft(project.id),
        lastAnalysisId: analysis.id,
      });
      setDraft((previous) => ({ ...previous, lastAnalysisId: analysis.id }));
      focusResultsRef.current = true;
      void queryClient.invalidateQueries({
        queryKey: queryKeys.analyses(project.id),
      });
      toast.success(
        "Análise concluída",
        `${analysis.findings.length} ${analysis.findings.length === 1 ? "achado encontrado" : "achados encontrados"}.`,
      );
    },
    onError: (error) =>
      toast.error("Não foi possível analisar", getApiErrorMessage(error)),
  });

  async function handleOpenFile(file: File) {
    try {
      const text = await file.text();
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      const inferred = EXTENSION_LANGUAGES[extension];
      const patch: Partial<DraftState> = {
        code: text,
        filePath: file.name,
      };
      if (inferred && inferred !== draft.language) {
        patch.language = inferred;
      }
      patchDraft(patch);
      toast.info("Arquivo carregado", file.name);
    } catch {
      toast.error("Não consegui ler este arquivo", "Tente copiar o conteúdo.");
    }
  }

  // A análise recém-feita, ou a última salva no rascunho (ao voltar para a aba Revisão).
  const lastAnalysisQuery = useQuery({
    queryKey: queryKeys.analysis(draft.lastAnalysisId ?? ""),
    queryFn: ({ signal }) => analysisApi.get(draft.lastAnalysisId!, signal),
    enabled: Boolean(draft.lastAnalysisId) && !createMutation.data,
    retry: false,
  });
  const analysis = createMutation.data ?? lastAnalysisQuery.data;
  const isAnalyzing = createMutation.isPending || pendingSince !== undefined;
  const codeLength = draft.code.length;

  // Ao terminar, o foco e a rolagem vão para "Resultados": o resultado aparece abaixo de um editor
  // de 440 px e, sem isso, quem usa teclado ou leitor de tela não percebia.
  useEffect(() => {
    if (!analysis || !focusResultsRef.current) return;
    focusResultsRef.current = false;
    const heading = document.getElementById("resultados");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [analysis]);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* No celular o editor vem primeiro e a configuração (com o botão) depois: antes, era
          preciso colar o código e rolar de volta para cima para analisar. */}
      <div className="order-last space-y-4 lg:sticky lg:top-8 lg:order-none">
        <AnalysisConfigPanel
          language={draft.language}
          onLanguageChange={(value) => patchDraft({ language: value })}
          depth={draft.depth}
          onDepthChange={(value) => patchDraft({ depth: value })}
          categories={draft.categories}
          onCategoriesChange={(value) => patchDraft({ categories: value })}
          shortenings={draft.shortenings}
          onShorteningsChange={(value) => patchDraft({ shortenings: value })}
          nextSteps={draft.nextSteps}
          onNextStepsChange={(value) => patchDraft({ nextSteps: value })}
          onAnalyze={() => createMutation.mutate()}
          isAnalyzing={isAnalyzing}
          analyzingSince={pendingSince}
          error={
            createMutation.isError
              ? getApiErrorMessage(createMutation.error)
              : null
          }
          codeLength={codeLength}
        />
      </div>

      <div className="min-w-0 space-y-6">
        {codeLength === 0 ? (
          <div className="flex flex-wrap items-center gap-3 rounded-card border border-dashed border-line px-4 py-3">
            <Sparkles className="h-4 w-4 shrink-0 text-papaya-400" />
            <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-muted">
              Cole o trecho que você quer revisar — ou abra um arquivo do seu
              computador.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => patchDraft({ code: EXAMPLE_CODE })}
            >
              Inserir exemplo
            </Button>
          </div>
        ) : null}

        <CodeEditor
          language={draft.language}
          value={draft.code}
          onChange={(value) => patchDraft({ code: value })}
          height="440px"
          toolbar={
            <>
              <span className="mono-chip">
                {languageLabel(draft.language || "texto")}
              </span>
              {draft.filePath ? (
                <span className="mono-chip max-w-[14rem] truncate">
                  {draft.filePath}
                </span>
              ) : null}
              <span className="ml-auto font-mono text-[11px] text-subtle">
                {formatChars(codeLength)}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                Abrir arquivo
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={codeLength === 0}
                onClick={() => setConfirmClear(true)}
              >
                <Eraser className="h-3.5 w-3.5" />
                Limpar
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".js,.jsx,.mjs,.cjs,.ts,.tsx,.py,.java,.go,.rs,.php,.cs,.txt"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleOpenFile(file);
                  event.target.value = "";
                }}
              />
            </>
          }
        />

        <ConfirmDialog
          open={confirmClear}
          title="Limpar o editor?"
          description="O código e o rascunho salvo neste navegador serão apagados. Não dá para desfazer."
          confirmLabel="Limpar"
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => {
            clearDraft(project.id);
            setDraft((previous) => ({ ...previous, code: "", filePath: "" }));
            setConfirmClear(false);
          }}
        />

        {analysis ? (
          <AnalysisResults key={analysis.id} analysis={analysis} />
        ) : (
          <div className="rounded-card border border-dashed border-line px-6 py-10 text-center">
            <p className="text-[13px] leading-relaxed text-muted">
              Assim que a análise terminar, os achados aparecem aqui, com
              severidade, linha e sugestão de correção.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
