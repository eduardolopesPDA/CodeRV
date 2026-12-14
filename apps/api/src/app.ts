// App Express sem o listen: server.ts sobe a porta, os testes usam o app direto (supertest).
import "dotenv/config";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { analysisRouter, projectAnalysesRouter } from "./modules/analysis/analysis.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { projectsRouter } from "./modules/projects/projects.routes";
import { errorHandler } from "./infra/error-handler";

const WEB_ORIGIN = process.env.WEB_ORIGIN ?? "http://localhost:5173";
const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/;

function isAllowedOrigin(origin: string): boolean {
  if (origin === WEB_ORIGIN) return true;
  // Em desenvolvimento, o Vite pode subir em outra porta se a padrão estiver ocupada;
  // aceitar qualquer localhost evita CORS quebrar só por causa disso.
  if (process.env.NODE_ENV !== "production" && LOCALHOST_ORIGIN.test(origin)) return true;
  return false;
}

export const app = express();
// Atrás de um proxy (ex.: Render, Nginx), req.ip seria o do proxy e os limites por IP do /auth
// valeriam para todos os usuários juntos. TRUST_PROXY diz quantos proxies confiar (ex.: 1).
if (process.env.TRUST_PROXY) {
  const hops = Number(process.env.TRUST_PROXY);
  app.set("trust proxy", Number.isNaN(hops) ? process.env.TRUST_PROXY : hops);
}
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(Object.assign(new Error("Not allowed by CORS"), { status: 403 }));
      }
    },
    credentials: true,
  })
);
app.use(cookieParser());
// O padrão do express.json é 100 KB, e 50 mil caracteres de código (o limite da análise) com
// acentos, CJK ou muitos escapes passam disso: a análise válida era recusada.
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRouter);
app.use("/projects", projectsRouter);
app.use("/projects/:projectId/analyses", projectAnalysesRouter);
app.use("/analyses", analysisRouter);

app.use(errorHandler);
