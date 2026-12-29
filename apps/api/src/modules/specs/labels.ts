import type { Depth, Severity } from "@prisma/client";

// Rótulos usados no texto da spec. O front tem os mesmos em apps/web/src/lib/labels.ts
// (não há pacote compartilhado): mudou lá, mude aqui.

export const CATEGORY_LABELS: Record<string, string> = {
  bugs: "Bugs",
  seguranca: "Segurança",
  performance: "Performance",
  legibilidade: "Legibilidade",
  boas_praticas: "Boas práticas",
};

export const SEVERITY_LABELS: Record<Severity, string> = { ALTA: "alta", MEDIA: "média", BAIXA: "baixa" };

export const DEPTH_LABELS: Record<Depth, string> = { RAPIDA: "Rápida", PADRAO: "Padrão", DETALHADA: "Detalhada" };

export const LANGUAGE_LABELS: Record<string, string> = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  python: "Python",
  java: "Java",
  go: "Go",
  rust: "Rust",
  php: "PHP",
  csharp: "C#",
};

export const EFFORT_LABELS: Record<string, string> = {
  pequeno: "esforço pequeno",
  medio: "esforço médio",
  grande: "esforço grande",
};
