import { prisma } from "../../infra/prisma/client";

export interface ProjectInput {
  name: string;
  description?: string | null;
}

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
