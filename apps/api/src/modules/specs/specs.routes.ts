import { Router } from "express";
import { z } from "zod";
import { parseBody } from "../../infra/validation";
import { AuthenticatedRequest, requireAuth } from "../auth/auth.middleware";
import { ProjectRequest, requireOwnedProject } from "../projects/project-access";
import {
  createSpec,
  deleteUserSpec,
  getUserSpec,
  InvalidSpecItemsError,
  listAnalysisSpecs,
  listProjectSpecs,
  renameUserSpec,
  SpecLimitError,
  SPEC_TITLE_MAX_CHARS,
} from "./specs.service";

const positions = z.array(z.number().int().min(0)).max(100).default([]);

const titleSchema = z
  .string()
  .trim()
  .max(SPEC_TITLE_MAX_CHARS, `O título pode ter até ${SPEC_TITLE_MAX_CHARS} caracteres.`);

const renameSpecSchema = z.object({ title: titleSchema.min(1, "Dê um título à spec.") });

const createSpecSchema = z.object({
  title: titleSchema.optional(),
  findingIds: z.array(z.string()).max(500).default([]),
  shortenings: positions,
  nextSteps: positions,
});

export const analysisSpecsRouter = Router({ mergeParams: true });
analysisSpecsRouter.use(requireAuth);

analysisSpecsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const specs = await listAnalysisSpecs(req.params.analysisId, req.userId!);
  if (!specs) return res.status(404).json({ error: "NOT_FOUND" });
  res.json(specs);
});

analysisSpecsRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const input = parseBody(createSpecSchema, req.body, res);
  if (!input) return;

  const { title, ...selection } = input;
  try {
    const spec = await createSpec(req.params.analysisId, req.userId!, selection, title);
    if (!spec) return res.status(404).json({ error: "NOT_FOUND" });
    res.status(201).json(spec);
  } catch (err) {
    if (err instanceof InvalidSpecItemsError) return res.status(400).json({ error: "INVALID_SPEC_ITEMS" });
    if (err instanceof SpecLimitError) return res.status(400).json({ error: "SPEC_LIMIT" });
    throw err;
  }
});

export const projectSpecsRouter = Router({ mergeParams: true });
projectSpecsRouter.use(requireAuth);

projectSpecsRouter.get("/", requireOwnedProject("projectId"), async (req: ProjectRequest, res) => {
  res.json(await listProjectSpecs(req.project!.id));
});

export const specsRouter = Router();
specsRouter.use(requireAuth);

specsRouter.get("/:id", async (req: AuthenticatedRequest, res) => {
  const spec = await getUserSpec(req.params.id, req.userId!);
  if (!spec) return res.status(404).json({ error: "NOT_FOUND" });
  res.json(spec);
});

specsRouter.patch("/:id", async (req: AuthenticatedRequest, res) => {
  const input = parseBody(renameSpecSchema, req.body, res);
  if (!input) return;

  const spec = await renameUserSpec(req.params.id, req.userId!, input.title);
  if (!spec) return res.status(404).json({ error: "NOT_FOUND" });
  res.json(spec);
});

specsRouter.delete("/:id", async (req: AuthenticatedRequest, res) => {
  if (!(await deleteUserSpec(req.params.id, req.userId!))) {
    return res.status(404).json({ error: "NOT_FOUND" });
  }
  res.status(204).end();
});
