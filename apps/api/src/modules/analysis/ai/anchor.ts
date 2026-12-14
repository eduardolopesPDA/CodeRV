import type { AiFinding } from "./schema";

// Ancoragem dos achados da IA no código (docs/specs/coderv-com-claude.md, §9.3):
// a linha informada só vale se o trecho citado (snippet) estiver nela.

export interface AnchoredFinding extends AiFinding {
  lineCorrected: boolean;
}

export interface RejectedFinding {
  finding: AiFinding;
  reason: string;
}

// O snippet deve ser uma linha; se vier com várias, vale a primeira não vazia.
function snippetLine(snippet: string | null): string | null {
  return (
    snippet
      ?.split("\n")
      .map((line) => line.trim())
      .find(Boolean) ?? null
  );
}

export function anchorFindings(
  code: string,
  findings: AiFinding[]
): { accepted: AnchoredFinding[]; rejected: RejectedFinding[] } {
  const lines = code.split("\n");
  const accepted: AnchoredFinding[] = [];
  const rejected: RejectedFinding[] = [];

  for (const finding of findings) {
    // Achado do arquivo todo: não há linha para conferir.
    if (finding.line === null) {
      accepted.push({ ...finding, lineCorrected: false });
      continue;
    }

    const snippet = snippetLine(finding.snippet);
    if (!snippet) {
      rejected.push({ finding, reason: "faltou o snippet (o trecho exato da linha apontada)" });
      continue;
    }

    if (lines[finding.line - 1]?.includes(snippet)) {
      accepted.push({ ...finding, lineCorrected: false });
      continue;
    }

    const matches = lines.flatMap((text, index) => (text.includes(snippet) ? [index + 1] : []));
    if (matches.length === 0) {
      rejected.push({ finding, reason: `o trecho ${JSON.stringify(snippet)} não aparece no código` });
      continue;
    }

    const nearest = matches.reduce((best, line) =>
      Math.abs(line - (finding.line as number)) < Math.abs(best - (finding.line as number)) ? line : best
    );
    accepted.push({ ...finding, line: nearest, lineCorrected: true });
  }

  return { accepted, rejected };
}
