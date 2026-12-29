// Configuração da CLI do Prisma 7 (prisma generate, migrate deploy, migrate diff).
// O Prisma 7 não lê o .env sozinho; o dotenv carrega apps/api/.env quando existe (no CI as
// variáveis já vêm do ambiente). A conexão da aplicação fica em src/infra/prisma/client.ts.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // process.env em vez de env(): o env() lança erro sem a variável, e o prisma generate não
    // precisa de banco. Na Vercel com Neon, DATABASE_URL passa pelo pooler (PgBouncer), que não
    // serve para migrações; a CLI usa a conexão direta, DATABASE_URL_UNPOOLED.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
    // Só usado pela checagem de deriva do CI (migrate diff a partir das migrações).
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
