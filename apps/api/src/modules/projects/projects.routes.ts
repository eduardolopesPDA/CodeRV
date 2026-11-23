import { Router } from "express";
import { z } from "zod";
import { AuthenticatedRequest, requireAuth } from "../auth/auth.middleware";
import {
  createProject,
  getUserProject,
  listProjectsForUser,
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
});

projectsRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const parsed = projectInputSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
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
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const updated = await updateProject(req.params.id, parsed.data);
  res.json(updated);
});
