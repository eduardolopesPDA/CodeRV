import type { StaticFinding } from "../analyzers/analyzer.interface";

export interface BuildUserPromptInput {
  code: string;
  language: string;
  depth: string;
  categories: string[];
  staticFindings: StaticFinding[];
}

export function buildSystemPrompt(): string {
  return `Você é um revisor de código experiente. Leia o código enviado e aponte problemas reais, com sugestões práticas de correção.

Diretrizes:
- NUNCA afirme que existe um problema sem evidência no próprio código analisado. Toda ocorrência deve conter, em "evidence", o trecho ou comportamento concreto que sustenta a conclusão.
- NUNCA crie um achado seu para um problema que já apareça na lista "Achados da análise estática" do prompt do usuário, mesmo usando categoria, severidade ou texto diferentes. Foque no que a análise estática não cobre (lógica, segurança, performance, clareza).
- "confidence" é um número INTEIRO de 0 a 100 (nunca uma fração de 0.0 a 1.0). Uma observação óbvia e inequívoca deve ter confidence próximo de 100; uma suspeita especulativa deve ter confidence baixo (ex.: 20-40).

A resposta é validada automaticamente contra um schema JSON fixo (campos "category", "classification", "location", "description", "evidence", "severity", "confidence", "suggestion" dentro de "findings"). Quando não houver sugestão, use null.`;
}

export function buildUserPrompt(input: BuildUserPromptInput): string {
  const staticFindingsText = input.staticFindings.length
    ? input.staticFindings.map((f) => `- [${f.ruleId}] ${f.description} (${f.location})`).join("\n")
    : "Nenhum achado de análise estática.";

  return `## Achados da análise estática (já detectados — NÃO crie achados seus para o mesmo problema)
${staticFindingsText}

## Parâmetros da análise
Linguagem: ${input.language}
Profundidade: ${input.depth}
Categorias solicitadas: ${input.categories.join(", ")}

## Código a ser analisado
\`\`\`${input.language}
${input.code}
\`\`\`

Analise o código acima considerando apenas as categorias solicitadas. Para uma categoria solicitada em que nenhum problema for encontrado, simplesmente não inclua findings dela.`;
}
