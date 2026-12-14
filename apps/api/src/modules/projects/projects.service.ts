import { prisma } from "../../infra/prisma/client";

export interface ProjectInput {
  name: string;
  description?: string | null;
  context?: string | null;
}

// Limites dos arquivos-chave (docs/specs/coderv-com-claude.md, §7.1): tudo vai no prompt de
// cada análise do projeto, então o total fica bem abaixo do teto de tokens.
export const PROJECT_CONTEXT_MAX_CHARS = 4_000;
// Nome e descrição aparecem em listas e no cabeçalho; sem teto, um cadastro qualquer gravava
// até 1 MB (o limite do corpo) em cada campo.
export const PROJECT_NAME_MAX_CHARS = 100;
export const PROJECT_DESCRIPTION_MAX_CHARS = 500;
export const PROJECT_FILE_MAX_CHARS = 15_000;
const PROJECT_FILES_MAX_COUNT = 5;
const PROJECT_FILES_MAX_TOTAL_CHARS = 40_000;

export class ProjectFilesLimitError extends Error {}

export async function listProjectsForUser(userId: string) {
  return prisma.project.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}

// Retorna null tanto para projeto inexistente quanto para projeto de outro
// usuário, para não revelar a existência de projetos alheios.
export async function getUserProject(projectId: string, userId: string) {
  return prisma.project.findFirst({ where: { id: projectId, userId } });
}

export async function createProject(userId: string, input: ProjectInput) {
  return prisma.project.create({
    data: { userId, ...input },
  });
}

export async function updateProject(projectId: string, input: Partial<ProjectInput>) {
  return prisma.project.update({
    where: { id: projectId },
    data: input,
  });
}

export async function listProjectFiles(projectId: string) {
  return prisma.projectFile.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
  });
}

// Cria o arquivo ou substitui o conteúdo de um caminho já existente. Os limites contam o
// projeto como ficaria depois da troca. Devolve null se o projeto sumiu no meio do caminho.
export async function saveProjectFile(projectId: string, input: { path: string; content: string }) {
  return prisma.$transaction(async (tx) => {
    // Trava a linha do projeto até o fim da transação: sem isso, gravações simultâneas liam a
    // mesma contagem antes de qualquer uma inserir, e juntas passavam do limite de arquivos.
    const locked = await tx.$queryRaw<unknown[]>`SELECT id FROM "Project" WHERE id = ${projectId} FOR UPDATE`;
    if (locked.length === 0) return null;
    const others = await tx.projectFile.findMany({
      where: { projectId, path: { not: input.path } },
      select: { content: true },
    });
    if (others.length + 1 > PROJECT_FILES_MAX_COUNT) {
      throw new ProjectFilesLimitError(`Um projeto pode ter no máximo ${PROJECT_FILES_MAX_COUNT} arquivos-chave.`);
    }
    const total = others.reduce((sum, file) => sum + file.content.length, input.content.length);
    if (total > PROJECT_FILES_MAX_TOTAL_CHARS) {
      throw new ProjectFilesLimitError(
        `Os arquivos-chave somam no máximo ${PROJECT_FILES_MAX_TOTAL_CHARS.toLocaleString("pt-BR")} caracteres.`
      );
    }
    return tx.projectFile.upsert({
      where: { projectId_path: { projectId, path: input.path } },
      create: { projectId, ...input },
      update: { content: input.content },
    });
  });
}

// Filtra pelo projeto na própria consulta: id de arquivo de outro projeto não apaga nada.
export async function deleteProjectFile(projectId: string, fileId: string): Promise<boolean> {
  const { count } = await prisma.projectFile.deleteMany({ where: { id: fileId, projectId } });
  return count > 0;
}
