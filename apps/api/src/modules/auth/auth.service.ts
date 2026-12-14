import { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import { prisma } from "../../infra/prisma/client";

const PASSWORD_SALT_ROUNDS = 10;

export class EmailInUseError extends Error {}

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

export async function registerUser(email: string, name: string, password: string) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new EmailInUseError();
  }

  const passwordHash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);

  try {
    return await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
      },
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new EmailInUseError();
    }
    throw err;
  }
}

export async function getUserById(id: string) {
  return prisma.user.findUnique({ where: { id } });
}

// Hash de uma senha qualquer, para o login de e-mail inexistente também rodar o bcrypt: sem isso,
// a resposta vinha ~50-100 ms mais rápido e revelava quais e-mails têm conta.
let dummyHash: Promise<string> | undefined;

export async function validateCredentials(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    dummyHash ??= bcrypt.hash("senha-ficticia-para-igualar-o-tempo", PASSWORD_SALT_ROUNDS);
    await bcrypt.compare(password, await dummyHash);
    return null;
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) return null;

  return user;
}
