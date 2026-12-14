import { Router } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { z } from "zod";
import { EmailInUseError, getUserById, registerUser, validateCredentials } from "./auth.service";
import { AuthenticatedRequest, requireAuth } from "./auth.middleware";
import { clearAuthCookie, setAuthCookie } from "./cookies";
import { signToken } from "./jwt";

export const authRouter = Router();

// Tentativas de login por IP e e-mail: sem isso, a força bruta de senha não tinha limite.
// Logins certos não contam. Atrás de proxy, o IP só é o do cliente com TRUST_PROXY (app.ts).
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_LOGIN_LIMIT ?? 10),
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return `${ipKeyGenerator(req.ip ?? "anonymous")}:${email}`;
  },
  message: { error: "TOO_MANY_LOGIN_ATTEMPTS" },
});

// Cadastros por IP: o cadastro é aberto, e cada conta nova ganha cota de IA própria. Também
// limita a descoberta de e-mails cadastrados pelo 409 EMAIL_IN_USE.
const registerRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.AUTH_REGISTER_HOURLY_LIMIT ?? 10),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? "anonymous"),
  message: { error: "TOO_MANY_REGISTRATIONS" },
});

const registerSchema = z.object({
  email: z.email(),
  name: z.string().min(1),
  password: z.string().min(8),
});

authRouter.post("/register", registerRateLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: z.flattenError(parsed.error) });
  }

  const { email, name, password } = parsed.data;

  try {
    const user = await registerUser(email, name, password);
    setAuthCookie(res, signToken(user.id));
    res.status(201).json({ user: { id: user.id, email: user.email, name: user.name } });
  } catch (err) {
    if (err instanceof EmailInUseError) {
      return res.status(409).json({ error: "EMAIL_IN_USE" });
    }
    throw err;
  }
});

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

authRouter.post("/login", loginRateLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: z.flattenError(parsed.error) });
  }

  const { email, password } = parsed.data;
  const user = await validateCredentials(email, password);
  if (!user) {
    return res.status(401).json({ error: "INVALID_CREDENTIALS" });
  }

  setAuthCookie(res, signToken(user.id));
  res.json({ user: { id: user.id, email: user.email, name: user.name } });
});

authRouter.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.status(204).send();
});

authRouter.get("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await getUserById(req.userId!);
  if (!user) {
    return res.status(401).json({ error: "UNAUTHORIZED" });
  }
  res.json({ user: { id: user.id, email: user.email, name: user.name } });
});
