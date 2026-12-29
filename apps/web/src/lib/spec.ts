// Nome do arquivo baixado: spec-<projeto>-<data da revisão, no fuso de São Paulo>.md
export function specFileName(
  projectName: string,
  analysisCreatedAt: string,
): string {
  const slug = projectName
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  // "en-CA" formata como AAAA-MM-DD.
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date(analysisCreatedAt));
  return `spec-${slug || "projeto"}-${date}.md`;
}
