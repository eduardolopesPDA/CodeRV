// Nome do arquivo baixado: spec-<título ou projeto>-<data da revisão, no fuso de São Paulo>.md
export function specFileName(name: string, analysisCreatedAt: string): string {
  const slug = plain(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  // "en-CA" formata como AAAA-MM-DD.
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date(analysisCreatedAt));
  return `spec-${slug || "projeto"}-${date}.md`;
}

// O título que a API gera quando o usuário não dá um (apps/api/src/modules/specs/build-spec.ts).
const AUTOMATIC_TITLE = /^\d+ tarefas? da revisão de \d{2}\/\d{2}\/\d{4}$/;

// Título próprio vai no nome do arquivo; o automático daria um nome repetitivo, então vai o projeto.
export function specDownloadName(
  title: string,
  projectName: string,
  analysisCreatedAt: string,
): string {
  return specFileName(
    AUTOMATIC_TITLE.test(title) ? projectName : title,
    analysisCreatedAt,
  );
}

// Sem acentos e em minúsculas, para buscar e montar nome de arquivo.
function plain(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/** Busca pelo título, ignorando acentos e maiúsculas; termo vazio aceita tudo. */
export function matchesTitle(title: string, search: string): boolean {
  return plain(title).includes(plain(search.trim()));
}

export function downloadMarkdown(fileName: string, content: string): void {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/markdown;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
