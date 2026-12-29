// App Express sem o listen: server.ts sobe a porta, os testes usam o app direto (supertest).
import "dotenv/config";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { analysisRouter, projectAnalysesRouter } from "./modules/analysis/analysis.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { projectsRouter } from "./modules/projects/projects.routes";
import { analysisSpecsRouter, projectSpecsRouter, specsRouter } from "./modules/specs/specs.routes";
import { parseAllowedOrigins } from "./infra/allowed-origins";
import { errorHandler } from "./infra/error-handler";

const allowedOrigins = parseAllowedOrigins(process.env.WEB_ORIGIN, process.env.NODE_ENV);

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
      // Sem Origin: não é um fetch de outra origem (curl, supertest, healthcheck).
      if (!origin || allowedOrigins.has(origin)) {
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
app.use("/projects/:projectId/specs", projectSpecsRouter);
app.use("/analyses/:analysisId/specs", analysisSpecsRouter);
app.use("/analyses", analysisRouter);
app.use("/specs", specsRouter);

app.use(errorHandler);
