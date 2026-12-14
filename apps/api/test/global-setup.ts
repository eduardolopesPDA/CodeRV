import { execSync } from "node:child_process";
import { createPrismaClient } from "../src/infra/prisma/client";

// Testes de integração usam um banco só deles, apontado por TEST_DATABASE_URL. Sem a variável,
// esses testes são pulados. Com ela, as migrações são aplicadas e as tabelas esvaziadas, então
// o nome do banco precisa terminar em "_test": nunca apagar o banco de desenvolvimento.
export default async function setup(): Promise<void> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return;
  const database = new URL(url).pathname.replace(/^\//, "");
  if (!database.endsWith("_test")) {
    throw new Error(`TEST_DATABASE_URL precisa apontar para um banco terminado em "_test" (recebido: "${database}")`);
  }

  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });

  const prisma = createPrismaClient(url);
  await prisma.$executeRawUnsafe('TRUNCATE "Finding", "Analysis", "ProjectFile", "Project", "User" CASCADE');
  await prisma.$disconnect();
}
