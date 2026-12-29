import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye, FileText, Pencil, Search, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Spinner";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useProject } from "@/features/projects/ProjectLayout";
import { getApiErrorMessage } from "@/lib/api/errors";
import { specsApi } from "@/lib/api/specs";
import type { ProjectSpec, Spec } from "@/lib/api/types";
import { formatDate, formatDateTime, plural } from "@/lib/format";
import { queryKeys } from "@/lib/query/keys";
import { downloadMarkdown, matchesTitle, specDownloadName } from "@/lib/spec";
import { RenameSpecDialog } from "./RenameSpecDialog";
import { SpecDialog } from "./SpecDialog";

export function SpecsPage() {
  const { project } = useProject();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [viewing, setViewing] = useState<{
    spec: Spec;
    fileName: string;
  } | null>(null);
  const [toRemove, setToRemove] = useState<ProjectSpec | null>(null);

  const [toRename, setToRename] = useState<ProjectSpec | null>(null);

  const specsQuery = useQuery({
    queryKey: queryKeys.specs(project.id),
    queryFn: ({ signal }) => specsApi.listByProject(project.id, signal),
  });

  // A lista vem sem o texto: ele é buscado só ao ver ou baixar.
  const openMutation = useMutation({
    mutationFn: async ({
      summary,
      action,
    }: {
      summary: ProjectSpec;
      action: "ver" | "baixar";
    }) => {
      const spec = await queryClient.fetchQuery({
        queryKey: queryKeys.spec(summary.id),
        queryFn: ({ signal }) => specsApi.get(summary.id, signal),
      });
      const fileName = specDownloadName(
        spec.title,
        project.name,
        summary.analysisCreatedAt,
      );
      if (action === "ver") setViewing({ spec, fileName });
      else downloadMarkdown(fileName, spec.content);
    },
    onError: (error) =>
      toast.error("Não foi possível abrir a spec", getApiErrorMessage(error)),
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      specsApi.rename(id, title),
    onSuccess: (spec) => {
      // O texto em cache tem o título antigo no cabeçalho.
      queryClient.setQueryData(queryKeys.spec(spec.id), spec);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.specs(project.id),
      });
      setToRename(null);
      toast.success("Título atualizado", spec.title);
    },
    onError: (error) =>
      toast.error("Não foi possível renomear", getApiErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (summary: ProjectSpec) => specsApi.remove(summary.id),
    onSuccess: (_, summary) => {
      queryClient.removeQueries({ queryKey: queryKeys.spec(summary.id) });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.specs(project.id),
      });
      // O histórico guarda quantas specs cada revisão tem.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.analyses(project.id),
      });
      toast.info("Spec excluída", summary.title);
    },
    onError: (error) =>
      toast.error("Não foi possível excluir", getApiErrorMessage(error)),
  });

  if (specsQuery.isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (specsQuery.isError) {
    return (
      <ErrorState
        message="Não consegui carregar as specs deste projeto."
        onRetry={() => void specsQuery.refetch()}
      />
    );
  }

  const specs = specsQuery.data ?? [];

  if (specs.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="h-5 w-5" />}
        title="Nenhuma spec ainda"
        description='Abra uma revisão, clique em "Montar spec" e marque o que quer resolver.'
        action={
          <Link to="../historico" className={buttonVariants()}>
            Ir para o histórico
          </Link>
        }
      />
    );
  }

  const visible = specs.filter((spec) => matchesTitle(spec.title, search));

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar pelo título"
          aria-label="Buscar specs pelo título"
          className="pl-9"
        />
      </div>

      {/* O leitor de tela ouve quantas specs sobraram na busca. */}
      <p role="status" className="sr-only">
        {search.trim() ? `${visible.length} de ${specs.length} specs` : ""}
      </p>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="Nada encontrado"
          description="Tente outro termo de busca."
        />
      ) : (
        <ul className="space-y-2">
          {visible.map((spec) => (
            <li
              key={spec.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-line bg-surface px-4 py-3"
            >
              <div className="min-w-0 flex-1 basis-64">
                <div className="flex items-start gap-1.5">
                  <h2 className="min-w-0 break-words text-[13px] font-semibold text-ink">
                    {spec.title}
                  </h2>
                  <button
                    type="button"
                    aria-label={`Editar título de ${spec.title}`}
                    title="Editar título"
                    onClick={() => setToRename(spec)}
                    className="-my-0.5 shrink-0 rounded-full p-1 text-subtle transition-colors hover:bg-raised hover:text-ink"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-0.5 text-[11px] text-subtle">
                  <span title={formatDateTime(spec.createdAt)}>
                    Gerada em {formatDate(spec.createdAt)}
                  </span>
                  {" · "}
                  {plural(spec.itemCount, "tarefa", "tarefas")}
                  {" · "}
                  <Link
                    to={`../historico/${spec.analysisId}`}
                    className="text-papaya-300 underline-offset-2 hover:underline"
                  >
                    revisão de {formatDateTime(spec.analysisCreatedAt)}
                  </Link>
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Ver ${spec.title}`}
                  onClick={() =>
                    openMutation.mutate({ summary: spec, action: "ver" })
                  }
                >
                  <Eye className="h-3.5 w-3.5" />
                  Ver
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Baixar ${spec.title}`}
                  onClick={() =>
                    openMutation.mutate({ summary: spec, action: "baixar" })
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Excluir ${spec.title}`}
                  onClick={() => setToRemove(spec)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <SpecDialog
        spec={viewing?.spec ?? null}
        fileName={viewing?.fileName ?? ""}
        onClose={() => setViewing(null)}
      />
      {toRename ? (
        <RenameSpecDialog
          key={toRename.id}
          currentTitle={toRename.title}
          saving={renameMutation.isPending}
          onClose={() => setToRename(null)}
          onSave={(title) => renameMutation.mutate({ id: toRename.id, title })}
        />
      ) : null}
      <ConfirmDialog
        open={toRemove !== null}
        title="Excluir spec?"
        description={
          toRemove
            ? `A spec "${toRemove.title}" será apagada. A revisão continua no histórico. Não dá para desfazer.`
            : ""
        }
        confirmLabel="Excluir"
        onCancel={() => setToRemove(null)}
        onConfirm={() => {
          if (toRemove) deleteMutation.mutate(toRemove);
          setToRemove(null);
        }}
      />
    </div>
  );
}
