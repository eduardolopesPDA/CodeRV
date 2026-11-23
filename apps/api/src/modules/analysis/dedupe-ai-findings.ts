import type { AiFinding } from "./ai/schema";
import type { StaticFinding } from "./analyzers/analyzer.interface";

const key = (line: number, category: string) => `${line}:${category}`;

// O modelo às vezes ignora a instrução de não duplicar achados da análise
// estática (observado de forma inconsistente entre chamadas). Como isso não
// pode ser garantido só por prompt, filtramos de forma determinística aqui:
// um achado de IA na mesma linha e na mesma categoria de um achado estático
// quase sempre é o mesmo problema relatado duas vezes. Achados de outra
// categoria na mesma linha (ex.: segurança onde o linter só viu estilo) ficam.
export function filterDuplicateAiFindings(
  aiFindings: AiFinding[],
  staticFindings: StaticFinding[]
): AiFinding[] {
  const staticKeys = new Set(staticFindings.map((f) => key(f.line, f.category)));

  return aiFindings.filter((finding) => {
    if (finding.line === null || !staticKeys.has(key(finding.line, finding.category))) return true;

    console.warn(
      `Achado de IA ignorado por parecer duplicata de um achado estático (linha ${finding.line}, ${finding.category}): "${finding.description}"`
    );
    return false;
  });
}
