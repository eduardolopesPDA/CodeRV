// Entrada da API na Vercel (api/index.ts, na raiz do repositório, reexporta este app).
// Front e API ficam no mesmo endereço: o front em "/", a API em "/api". Assim o cookie de sessão
// (httpOnly, SameSite=Lax) funciona sem domínio próprio. O app.use tira o prefixo, e as rotas
// continuam as mesmas do server.ts (dev), que não muda.
import "./vercel-env";
import express from "express";
import { app } from "./app";

const vercelApp = express();
vercelApp.disable("x-powered-by");
vercelApp.use("/api", app);

export default vercelApp;
