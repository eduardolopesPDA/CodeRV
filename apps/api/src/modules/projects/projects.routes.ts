import { Router } from "express";
import { z } from "zod";
import { parseBody } from "../../infra/validation";
import { AuthenticatedRequest, requireAuth } from "../auth/auth.middleware";
import { ProjectRequest, requireOwnedProject } from "./project-access";
import {
  createProject,
  deleteProjectFile,
  listProjectFiles,
  listProjectsForUser,
  PROJECT_CONTEXT_MAX_CHARS,
  PROJECT_DESCRIPTION_MAX_CHARS,
  PROJECT_FILE_MAX_CHARS,
  PROJECT_NAME_MAX_CHARS,
  ProjectFilesLimitError,
  saveProjectFile,
  updateProject,
} from "./projects.service";

export const projectsRouter = Router();

projectsRouter.use(requireAuth);

const ownedProject = requireOwnedProject("id");

projectsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const projects = await listProjectsForUser(req.userId!);
  res.json(projects);
});

const projectInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Dê um nome ao projeto.")
    .max(PROJECT_NAME_MAX_CHARS, `O nome pode ter até ${PROJECT_NAME_MAX_CHARS} caracteres.`),
  description: z
    .string()
    .max(PROJECT_DESCRIPTION_MAX_CHARS, `A descrição pode ter até ${PROJECT_DESCRIPTION_MAX_CHARS} caracteres.`)
    .nullish(),
  context: z
    .string()
    .max(
      PROJECT_CONTEXT_MAX_CHARS,
      `O contexto pode ter até ${PROJECT_CONTEXT_MAX_CHARS.toLocaleString("pt-BR")} caracteres.`
    )
    .nullish(),
});

projectsRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const input = parseBody(projectInputSchema, req.body, res);
  if (!input) return;

  const project = await createProject(req.userId!, input);
  res.status(201).json(project);
});

projectsRouter.get("/:id", ownedProject, async (req: ProjectRequest, res) => {
  res.json(req.project);
});

const projectUpdateSchema = projectInputSchema.partial();

projectsRouter.patch("/:id", ownedProject, async (req: ProjectRequest, res) => {
  const input = parseBody(projectUpdateSchema, req.body, res);
  if (!input) return;

  const updated = await updateProject(req.project!.id, input);
  res.json(updated);
});

projectsRouter.get("/:id/files", ownedProject, async (req: ProjectRequest, res) => {
  res.json(await listProjectFiles(req.project!.id));
});

const projectFileSchema = z.object({
  path: z.string().trim().min(1, "Informe o nome do arquivo.").max(200),
  content: z
    .string()
    .min(1, "O arquivo está vazio.")
    .max(
      PROJECT_FILE_MAX_CHARS,
      `Cada arquivo pode ter até ${PROJECT_FILE_MAX_CHARS.toLocaleString("pt-BR")} caracteres.`
    ),
});

projectsRouter.put("/:id/files", ownedProject, async (req: ProjectRequest, res) => {
  const input = parseBody(projectFileSchema, req.body, res);
  if (!input) return;

  try {
    const file = await saveProjectFile(req.project!.id, input);
    if (!file) return res.status(404).json({ error: "NOT_FOUND" });
    res.json(file);
  } catch (err) {
    if (err instanceof ProjectFilesLimitError) {
      return res.status(400).json({ error: "PROJECT_FILES_LIMIT" });
    }
    throw err;
  }
});

projectsRouter.delete("/:id/files/:fileId", ownedProject, async (req: ProjectRequest, res) => {
  // O arquivo também é conferido contra o projeto: fileId de outro projeto responde 404.
  if (!(await deleteProjectFile(req.project!.id, req.params.fileId))) {
    return res.status(404).json({ error: "NOT_FOUND" });
  }

  res.status(204).end();
});
