import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Input";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Surface } from "@/components/ui/Surface";
import { Skeleton } from "@/components/ui/Spinner";
import { PageHeader } from "@/components/layout/PageHeader";
import { projectsApi } from "@/lib/api/projects";
import { queryKeys } from "@/lib/query/keys";
import { firstName, formatRelative, greeting } from "@/lib/format";
import { useAuth } from "@/features/auth/AuthContext";
import type { Project, ProjectInput } from "@/lib/api/types";
import { getApiErrorMessage, getFieldError } from "@/lib/api/errors";
import { useToast } from "@/components/ui/Toast";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import {
  PROJECT_DESCRIPTION_MAX_CHARS,
  PROJECT_NAME_MAX_CHARS,
} from "@/lib/limits";

export function ProjectsPage() {
  const { user } = useAuth();
  useDocumentTitle("Projetos");
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects,
    queryFn: ({ signal }) => projectsApi.list(signal),
  });
  const filtered = useMemo(() => {
    const list = projectsQuery.data ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return list;
    return list.filter(
      (project) =>
        project.name.toLowerCase().includes(term) ||
        project.description?.toLowerCase().includes(term),
    );
  }, [projectsQuery.data, search]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`${greeting()}, ${user ? firstName(user.name) : ""}`}
        title="Seus projetos"
        description="Organize suas revisões de código por projeto."
        actions={
          <Button size="lg" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Novo projeto
          </Button>
        }
      />

      {(projectsQuery.data ?? []).length > 0 ? (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou descrição"
            aria-label="Buscar projetos"
            className="pl-9"
          />
        </div>
      ) : null}

      {projectsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-44" />
          ))}
        </div>
      ) : projectsQuery.isError ? (
        <ErrorState
          message="Não consegui carregar seus projetos."
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title={
            (projectsQuery.data ?? []).length === 0
              ? "Nenhum projeto ainda"
              : "Nada encontrado"
          }
          description={
            (projectsQuery.data ?? []).length === 0
              ? "Crie um projeto e cole o código que você quer revisar."
              : "Tente outro termo de busca."
          }
          action={
            (projectsQuery.data ?? []).length === 0 ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Criar primeiro projeto
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}

      <CreateProjectDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          toast.success(
            "Projeto criado",
            "Agora é só colar o código e analisar.",
          );
        }}
      />
    </div>
  );
}

function ProjectCard({ project }: { project: Project }) {
  return (
    <Link to={`/projects/${project.id}`} className="group block">
      <Surface hover className="flex h-full flex-col p-5">
        <h2 className="text-[15px] font-semibold leading-snug text-ink transition-colors group-hover:text-papaya-300">
          {project.name}
        </h2>

        <p className="mt-2 line-clamp-2 flex-1 text-[13px] leading-relaxed text-muted">
          {project.description ?? "Sem descrição ainda."}
        </p>

        <div className="mt-4 border-t border-line pt-3 text-right text-[11px] text-subtle">
          {formatRelative(project.createdAt)}
        </div>
      </Surface>
    </Link>
  );
}

function CreateProjectDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (project: Project) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    setError(null);
    setFieldErrors({});
    if (!name.trim()) {
      setError("Dê um nome ao projeto.");
      return;
    }
    setSaving(true);
    try {
      const input: ProjectInput = {
        name: name.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
      };
      const project = await projectsApi.create(input);
      await queryClient.invalidateQueries({ queryKey: queryKeys.projects });
      setName("");
      setDescription("");
      onCreated(project);
    } catch (err) {
      setError(getApiErrorMessage(err, "Não foi possível criar o projeto."));
      setFieldErrors({ name: getFieldError(err, "name") ?? "" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Novo projeto"
      description="Um projeto agrupa as revisões de código relacionadas."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="novo-projeto" loading={saving}>
            Criar projeto
          </Button>
        </>
      }
    >
      <form
        id="novo-projeto"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        {error ? (
          <p
            role="alert"
            className="rounded-field border border-sev-alta-line bg-sev-alta-soft px-3 py-2 text-[13px] text-sev-alta"
          >
            {error}
          </p>
        ) : null}

        <Field
          label="Nome do projeto"
          error={fieldErrors.name || null}
          required
        >
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              maxLength={PROJECT_NAME_MAX_CHARS}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: API de pagamentos"
            />
          )}
        </Field>

        <Field label="Descrição" hint="Opcional — o que este projeto faz.">
          {({ id, describedBy }) => (
            <Textarea
              id={id}
              aria-describedby={describedBy}
              rows={3}
              maxLength={PROJECT_DESCRIPTION_MAX_CHARS}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Uma API que processa cobranças recorrentes."
            />
          )}
        </Field>
      </form>
    </Dialog>
  );
}
