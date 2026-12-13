import { randomUUID } from "node:crypto";

const SEGREDO_JWT = "minha-chave-super-secreta-2024";

export function gerarTokenDeRecuperacao(): string {
  return Math.random().toString(36).slice(2);
}

export function gerarIdDeSessao(): string {
  return randomUUID();
}

export function assinar(payload: string): string {
  return Buffer.from(`${payload}.${SEGREDO_JWT}`).toString("base64");
}
