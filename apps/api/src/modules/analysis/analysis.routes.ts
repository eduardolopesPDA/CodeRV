import { NextFunction, Response, Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { Depth } from "@prisma/client";
import { z } from "zod";
import { AuthenticatedRequest, requireAuth } from "../auth/auth.middleware";
import { getUserProject } from "../projects/projects.service";
import { AiRefusalError, AiTruncatedError } from "./ai/llm-client";
import { ANALYSIS_CATEGORIES } from "./categories";
import { AI_CALLS_PER_WINDOW, AI_WINDOW_MINUTES, MAX_CODE_LENGTH } from "./limits";
import { createAnalysis, getUserAnalysis, listProjectAnalyses } from "./analysis.service";

function respondToKnownAiError(err: unknown, res: Response): boolean {
  if (err instanceof Anthropic.APIConnectionTimeoutError || err instanceof Anthropic.APIUserAbortError) {
    res.status(504).json({ error: "AI_TIMEOUT" });
    return true;
  }
  if (err instanceof Anthropic.RateLimitError) {
    res.status(429).json({ error: "AI_PROVIDER_RATE_LIMITED" });
    return true;
  }
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.CredentialsError) {
    res.status(503).json({ error: "AI_NOT_CONFIGURED" });
    return true;
  }
  if (err instanceof AiRefusalError) {
    res.status(422).json({ error: "AI_REFUSED" });
    return true;
  }
  if (err instanceof AiTruncatedError) {
    res.status(502).json({ error: "AI_TRUNCATED" });
    return true;
  }
  // 5xx da Anthropic (inclui 529, sobrecarga) depois dos retries do SDK.
  if (err instanceof Anthropic.InternalServerError) {
    res.status(503).json({ error: "AI_PROVIDER_UNAVAILABLE" });
    return true;
  }
  return false;
}

// Teto global de análises com IA por hora, somando todos os usuários: cada análise gasta
// créditos da Anthropic e o cadastro é aberto. Ajustável por AI_GLOBAL_HOURLY_LIMIT.
const globalAiRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.AI_GLOBAL_HOURLY_LIMIT ?? 60),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: () => "global",
  message: { error: "AI_GLOBAL_LIMIT" },
});

const aiCallRateLimiter = rateLimit({
  windowMs: AI_WINDOW_MINUTES * 60 * 1000,
  limit: AI_CALLS_PER_WINDOW,
  standardHeaders: true,
  legacyHeaders: false,
  // Por usuário logado; sem usuário, por IP (ipKeyGenerator agrupa IPv6 por bloco, para não
  // driblar o limite trocando de endereço).
  keyGenerator: (req) => (req as AuthenticatedRequest).userId ?? ipKeyGenerator(req.ip ?? "anonymous"),
  message: { error: "TOO_MANY_AI_REQUESTS" },
});

export const projectAnalysesRouter = Router({ mergeParams: true });
projectAnalysesRouter.use(requireAuth);

const categorySchema = z.enum(ANALYSIS_CATEGORIES);

const SUPPORTED_LANGUAGES = ["javascript", "typescript", "python", "java", "go", "rust", "php", "csharp"] as const;

const createAnalysisSchema = z.object({
  code: z
    .string()
    .min(1)
    .max(MAX_CODE_LENGTH, `O código não pode ultrapassar ${MAX_CODE_LENGTH} caracteres por análise`),
  language: z.enum(SUPPORTED_LANGUAGES),
  depth: z.enum(Depth),
  categories: z.array(categorySchema).min(1, "Escolha pelo menos uma categoria"),
  shortenings: z.boolean().default(true),
  nextSteps: z.boolean().default(true),
});

projectAnalysesRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const project = await getUserProject(req.params.projectId, req.userId!);
  if (!project) return res.status(404).json({ error: "NOT_FOUND" });

  res.json(await listProjectAnalyses(project.id));
});

// Dono e corpo são conferidos antes dos limitadores: requisição inválida ou para projeto alheio
// não conta na cota. Antes, contava, e 4 contas novas com 15 requisições inválidas cada
// esgotavam o teto global (60/h) e deixavam todos os usuários sem IA, sem gastar nada.
async function validateCreateAnalysis(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const project = await getUserProject(req.params.projectId, req.userId!);
  if (!project) return res.status(404).json({ error: "NOT_FOUND" });

  const parsed = createAnalysisSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: z.flattenError(parsed.error) });
  }
  res.locals.analysisInput = parsed.data;
  next();
}

projectAnalysesRouter.post(
  "/",
  validateCreateAnalysis,
  aiCallRateLimiter,
  globalAiRateLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const analysis = await createAnalysis(
        req.params.projectId,
        res.locals.analysisInput as z.infer<typeof createAnalysisSchema>
      );
      res.status(201).json(analysis);
    } catch (err) {
      if (respondToKnownAiError(err, res)) return;
      throw err;
    }
  }
);

export const analysisRouter = Router();
analysisRouter.use(requireAuth);

analysisRouter.get("/:id", async (req: AuthenticatedRequest, res) => {
  const analysis = await getUserAnalysis(req.params.id, req.userId!);
  if (!analysis) return res.status(404).json({ error: "NOT_FOUND" });

  res.json(analysis);
});
