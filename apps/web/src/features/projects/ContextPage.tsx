import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, FolderOpen, Info, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Spinner";
import { ErrorState } from "@/components/ui/States";
import { Surface } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { projectsApi } from "@/lib/api/projects";
import { getApiErrorMessage } from "@/lib/api/errors";
import { queryKeys } from "@/lib/query/keys";
import { formatNumber } from "@/lib/format";
import { AI_PROVIDER_NAME } from "@/lib/labels";
import type { Project, ProjectFile } from "@/lib/api/types";
import { useProject } from "./ProjectLayout";

// Mesmos limites da API (docs/specs/coderv-com-claude.md, §7.1); a API valida de novo.
const CONTEXT_MAX_CHARS = 4_000;
const FILE_MAX_CHARS = 15_000;
const FILES_MAX_COUNT = 5;
const FILES_MAX_TOTAL_CHARS = 40_000;

export function ContextPage() {
  const { project } = useProject();

  return (
    <div className="max-w-3xl space-y-6">
      <p className="text-[13px] leading-relaxed text-muted">
        O CodeRV usa estas informações em toda análise deste projeto para
        entender o propósito, a stack e as convenções do código. Tudo é
        opcional: sem contexto, a análise funciona do mesmo jeito.
      </p>

      <DescriptionSection project={project} />
      <FilesSection projectId={project.id} />

      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-subtle">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />A descrição e os
        arquivos-chave são enviados à API da {AI_PROVIDER_NAME} junto com cada
        análise deste projeto.
      </p>
    </div>
  );
}

// Ligado ao campo por aria-describedby: quem usa leitor de tela ouve o limite junto com o campo.
function CharCounter({
  id,
  count,
  max,
}: {
  id: string;
  count: number;
  max: number;
}) {
  return (
    <span
      id={id}
      className={cn(
        "font-mono text-[11px]",
        count > max ? "font-semibold text-sev-alta" : "text-subtle",
      )}
    >
      {formatNumber(count)} / {formatNumber(max)}
      {count > max ? " caracteres, acima do limite" : " caracteres"}
    </span>
  );
}

function DescriptionSection({ project }: { project: Project }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [draft, setDraft] = useState(project.context ?? "");

  const saved = project.context ?? "";
  const overLimit = draft.length > CONTEXT_MAX_CHARS;

  const saveMutation = useMutation({
    mutationFn: () =>
      projectsApi.update(project.id, { context: draft.trim() || null }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.project(project.id), updated);
      setDraft(updated.context ?? "");
      toast.success("Descrição salva");
    },
    onError: (error) =>
      toast.error("Não foi possível salvar", getApiErrorMessage(error)),
  });

  return (
    <Surface className="space-y-4 p-5">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">Descrição</h2>
        <p className="mt-1 text-[13px] text-muted">
          Objetivo do sistema, stack, convenções da equipe, o que mais ajudar a
          revisar o código.
        </p>
      </div>

      <Field
        label="Descrição do projeto"
        hint="Exemplo: valores em centavos, nunca float; queries sempre parametrizadas."
      >
        {({ id, describedBy }) => (
          <Textarea
            id={id}
            aria-describedby={[describedBy, "contador-descricao"]
              .filter(Boolean)
              .join(" ")}
            aria-invalid={overLimit}
            rows={7}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="API de uma loja em Express + Postgres. Convenções: ..."
          />
        )}
      </Field>

      <div className="flex items-center justify-between gap-3">
        <CharCounter
          id="contador-descricao"
          count={draft.length}
          max={CONTEXT_MAX_CHARS}
        />
        <Button
          size="sm"
          onClick={() => saveMutation.mutate()}
          loading={saveMutation.isPending}
          disabled={draft.trim() === saved.trim() || overLimit}
        >
          Salvar descrição
        </Button>
      </div>
    </Surface>
  );
}

function FilesSection({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pathInputRef = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState("");
  const [content, setContent] = useState("");

  const filesQuery = useQuery({
    queryKey: queryKeys.projectFiles(projectId),
    queryFn: ({ signal }) => projectsApi.listFiles(projectId, signal),
  });

  const refreshFiles = () =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.projectFiles(projectId),
    });

  const saveMutation = useMutation({
    mutationFn: () =>
      projectsApi.saveFile(projectId, { path: path.trim(), content }),
    onSuccess: (file) => {
      void refreshFiles();
      setPath("");
      setContent("");
      toast.success("Arquivo salvo", file.path);
    },
    onError: (error) =>
      toast.error(
        "Não foi possível salvar o arquivo",
        getApiErrorMessage(error),
      ),
  });

  const [fileToRemove, setFileToRemove] = useState<ProjectFile | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (file: ProjectFile) =>
      projectsApi.deleteFile(projectId, file.id),
    onSuccess: (_, file) => {
      void refreshFiles();
      toast.info("Arquivo removido", file.path);
    },
    onError: (error) =>
      toast.error(
        "Não foi possível remover o arquivo",
        getApiErrorMessage(error),
      ),
  });

  async function handleOpenFile(file: File) {
    try {
      setContent(await file.text());
      setPath(file.name);
    } catch {
      toast.error("Não consegui ler este arquivo", "Tente colar o conteúdo.");
    }
  }

  const files = filesQuery.data ?? [];
  const totalChars = files.reduce((sum, file) => sum + file.content.length, 0);
  const replacing = files.some((file) => file.path === path.trim());
  const canSave =
    path.trim().length > 0 &&
    content.length > 0 &&
    content.length <= FILE_MAX_CHARS;

  return (
    <Surface className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Arquivos-chave</h2>
          <p className="mt-1 text-[13px] text-muted">
            Arquivos que explicam o projeto, como README ou package.json.
          </p>
        </div>
        <span className="font-mono text-[11px] text-subtle">
          {files.length} de {FILES_MAX_COUNT} arquivos ·{" "}
          {formatNumber(totalChars)} / {formatNumber(FILES_MAX_TOTAL_CHARS)}{" "}
          caracteres
        </span>
      </div>

      {filesQuery.isLoading ? (
        <Skeleton className="h-12 w-full" />
      ) : filesQuery.isError ? (
        <ErrorState
          message="Não consegui carregar os arquivos-chave."
          onRetry={() => void filesQuery.refetch()}
        />
      ) : files.length > 0 ? (
        <ul className="divide-y divide-line rounded-card border border-line">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-3 px-4 py-2.5">
              <FileText className="h-4 w-4 shrink-0 text-subtle" />
              <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink">
                {file.path}
              </span>
              <span className="font-mono text-[11px] text-subtle">
                {formatNumber(file.content.length)} caracteres
              </span>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Editar ${file.path}`}
                onClick={() => {
                  setPath(file.path);
                  setContent(file.content);
                  // O formulário fica lá embaixo: sem isso, teclado e leitor de tela não viam a mudança.
                  pathInputRef.current?.focus();
                  pathInputRef.current?.scrollIntoView({ block: "center" });
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Remover ${file.path}`}
                loading={
                  deleteMutation.isPending &&
                  deleteMutation.variables?.id === file.id
                }
                onClick={() => setFileToRemove(file)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-card border border-dashed border-line px-4 py-3 text-[13px] text-subtle">
          Nenhum arquivo-chave ainda.
        </p>
      )}

      <div className="space-y-3 border-t border-line pt-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Nome do arquivo" className="min-w-[12rem] flex-1">
            {({ id, describedBy }) => (
              <Input
                ref={pathInputRef}
                id={id}
                aria-describedby={describedBy}
                value={path}
                maxLength={200}
                onChange={(event) => setPath(event.target.value)}
                placeholder="package.json"
              />
            )}
          </Field>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <FolderOpen className="h-4 w-4" />
            Abrir arquivo
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleOpenFile(file);
              event.target.value = "";
            }}
          />
        </div>

        <Field label="Conteúdo">
          {({ id, describedBy }) => (
            <Textarea
              id={id}
              aria-describedby={[describedBy, "contador-arquivo"]
                .filter(Boolean)
                .join(" ")}
              aria-invalid={content.length > FILE_MAX_CHARS}
              rows={8}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              className="font-mono text-[12px]"
              placeholder="Cole aqui o conteúdo do arquivo"
            />
          )}
        </Field>

        <div className="flex items-center justify-between gap-3">
          <CharCounter
            id="contador-arquivo"
            count={content.length}
            max={FILE_MAX_CHARS}
          />
          <Button
            size="sm"
            onClick={() => saveMutation.mutate()}
            loading={saveMutation.isPending}
            disabled={!canSave}
          >
            {replacing ? "Substituir arquivo" : "Adicionar arquivo"}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={fileToRemove !== null}
        title="Remover arquivo-chave?"
        description={
          fileToRemove
            ? `O arquivo ${fileToRemove.path} deixa de ser enviado à IA nas próximas análises. Não dá para desfazer.`
            : ""
        }
        confirmLabel="Remover"
        onCancel={() => setFileToRemove(null)}
        onConfirm={() => {
          if (fileToRemove) deleteMutation.mutate(fileToRemove);
          setFileToRemove(null);
        }}
      />
    </Surface>
  );
}
