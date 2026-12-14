import { Router } from "express";
import { z } from "zod";
import { AuthenticatedRequest, requireAuth } from "../auth/auth.middleware";
import {
  createProject,
  deleteProjectFile,
  getUserProject,
  listProjectFiles,
  listProjectsForUser,
  PROJECT_CONTEXT_MAX_CHARS,
  PROJECT_FILE_MAX_CHARS,
  ProjectFilesLimitError,
  saveProjectFile,
  updateProject,
} from "./projects.service";

export const projectsRouter = Router();

projectsRouter.use(requireAuth);

projectsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const projects = await listProjectsForUser(req.userId!);
  res.json(projects);
});

const projectInputSchema = z.object({
  name: z.string().min(1),
  description: z.string().nullish(),
  context: z
    .string()
    .max(
      PROJECT_CONTEXT_MAX_CHARS,
      `O contexto pode ter até ${PROJECT_CONTEXT_MAX_CHARS.toLocaleString("pt-BR")} caracteres.`
    )
    .nullish(),
});

projectsRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const parsed = projectInputSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: z.flattenError(parsed.error) });
  }

  const project = await createProject(req.userId!, parsed.data);
  res.status(201).json(project);
});

projectsRouter.get("/:id", async (req: AuthenticatedRequest, res) => {
  const project = await getUserProject(req.params.id, req.userId!);
  if (!project) {
    return res.status(404).json({ error: "NOT_FOUND" });
  }

  res.json(project);
});

const projectUpdateSchema = projectInputSchema.partial();

projectsRouter.patch("/:id", async (req: AuthenticatedRequest, res) => {
  const project = await getUserProject(req.params.id, req.userId!);
  if (!project) {
    return res.status(404).json({ error: "NOT_FOUND" });
  }

  const parsed = projectUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: z.flattenError(parsed.error) });
  }

  const updated = await updateProject(req.params.id, parsed.data);
  res.json(updated);
});

projectsRouter.get("/:id/files", async (req: AuthenticatedRequest, res) => {
  const project = await getUserProject(req.params.id, req.userId!);
  if (!project) {
    return res.status(404).json({ error: "NOT_FOUND" });
  }

  res.json(await listProjectFiles(project.id));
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

projectsRouter.put("/:id/files", async (req: AuthenticatedRequest, res) => {
  const project = await getUserProject(req.params.id, req.userId!);
  if (!project) {
    return res.status(404).json({ error: "NOT_FOUND" });
  }

  const parsed = projectFileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: z.flattenError(parsed.error) });
  }

  try {
    res.json(await saveProjectFile(project.id, parsed.data));
  } catch (err) {
    if (err instanceof ProjectFilesLimitError) {
      return res.status(400).json({ error: "PROJECT_FILES_LIMIT" });
    }
    throw err;
  }
});

projectsRouter.delete("/:id/files/:fileId", async (req: AuthenticatedRequest, res) => {
  const project = await getUserProject(req.params.id, req.userId!);
  if (!project || !(await deleteProjectFile(project.id, req.params.fileId))) {
    return res.status(404).json({ error: "NOT_FOUND" });
  }

  res.status(204).end();
});
