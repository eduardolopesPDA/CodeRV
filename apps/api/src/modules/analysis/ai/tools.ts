import type Anthropic from "@anthropic-ai/sdk";
import { ANALYSIS_CATEGORIES } from "../categories";
import { MAX_CODE_LENGTH } from "../limits";
import { z } from "zod";
import { summarizeProjectHistory } from "../project-history";
import { checkPackage } from "./osv";
import { CheckedLanguage, typeCheck } from "./type-check";

// Ferramentas que a IA pode chamar durante a revisão (docs/specs/coderv-com-claude.md, §8).
// Rodam no nosso servidor; só o check_package consulta um serviço externo (OSV.dev).

export interface ToolContext {
  code: string;
  language: string;
  // Projeto da análise; null quando a revisão roda fora de um projeto (eval).
  history: { projectId: string; previousAnalyses: number } | null;
}

interface ReviewTool {
  definition: Anthropic.Tool;
  // Se a ferramenta é oferecida nesta análise; sem a função, vale sempre.
  isAvailable?(ctx: ToolContext): boolean;
  run(input: unknown, ctx: ToolContext): unknown;
}

// Resultados longos encarecem as rodadas seguintes; a IA recebe no máximo isto por chamada.
const MAX_RESULT_CHARS = 4000;

const findTextInput = z.object({ query: z.string().min(1).max(200) });

const findText: ReviewTool = {
  definition: {
    name: "find_text",
    description:
      "Procura um texto literal (sem regex) no código analisado e devolve as linhas onde ele aparece. " +
      "Use para confirmar a linha exata de um problema ou se um identificador é definido ou usado em outro lugar.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Texto literal a procurar, até 200 caracteres." },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  run(input, { code }) {
    const { query } = findTextInput.parse(input);
    const hits = code.split("\n").flatMap((text, index) => (text.includes(query) ? [{ line: index + 1, text }] : []));
    return { total: hits.length, hits: hits.slice(0, 20) };
  },
};

// Mesmo teto de caracteres do código enviado para análise.
const typeCheckInput = z.object({ code: z.string().max(MAX_CODE_LENGTH).nullable() });

const CHECKED_LANGUAGES: readonly CheckedLanguage[] = ["typescript", "javascript"];

const typeCheckTool: ReviewTool = {
  definition: {
    name: "type_check",
    description:
      "Roda o compilador TypeScript sobre o código, sem executar nada, e devolve os erros de tipo (linha, código e mensagem). " +
      "Com code null, checa o código analisado. Para testar uma alteração, passe em code o arquivo inteiro já modificado. " +
      "Erros de import e de tipos do Node são ignorados, porque o trecho é checado isolado do projeto. " +
      "Os diagnósticos são indícios do compilador: confira no código antes de transformá-los em achado.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        code: {
          type: ["string", "null"],
          description: "Arquivo inteiro modificado, ou null para checar o código analisado.",
        },
      },
      required: ["code"],
      additionalProperties: false,
    },
  },
  isAvailable: ({ language }) => (CHECKED_LANGUAGES as readonly string[]).includes(language),
  run(input, { code, language }) {
    const parsed = typeCheckInput.parse(input);
    return typeCheck(parsed.code ?? code, language as CheckedLanguage);
  },
};

// Versão exata (sem ^, ~ ou faixas): o OSV só responde por versão.
const checkPackageInput = z.object({
  ecosystem: z.enum(["npm", "PyPI"]),
  name: z.string().min(1).max(214),
  version: z
    .string()
    .regex(/^[0-9A-Za-z][0-9A-Za-z.+_-]{0,99}$/, "use a versão exata, sem ^, ~ ou faixas (ex.: 4.17.1)"),
});

const checkPackageTool: ReviewTool = {
  definition: {
    name: "check_package",
    description:
      "Consulta vulnerabilidades conhecidas de uma dependência no OSV.dev e devolve até 5 (id, CVE, resumo, severidade e versões corrigidas). " +
      "Use só quando o código mostrar a versão do pacote (por exemplo, um package.json ou requirements.txt). " +
      "Passe a versão exata; se o código só tiver uma faixa como ^4.17.1, passe a versão base (4.17.1) e lembre que o resultado vale para ela. " +
      "Envia apenas ecossistema, nome e versão; nada do código.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        ecosystem: {
          type: "string",
          enum: ["npm", "PyPI"],
          description: "npm para JavaScript/TypeScript, PyPI para Python.",
        },
        name: { type: "string", description: "Nome do pacote, como aparece no gerenciador." },
        version: { type: "string", description: "Versão exata, ex.: 4.17.1." },
      },
      required: ["ecosystem", "name", "version"],
      additionalProperties: false,
    },
  },
  // Só as linguagens cujos gerenciadores o OSV cobre aqui (npm e PyPI).
  isAvailable: ({ language }) => ["javascript", "typescript", "python"].includes(language),
  run(input) {
    const { ecosystem, name, version } = checkPackageInput.parse(input);
    return checkPackage(ecosystem, name, version);
  },
};

const projectHistoryInput = z.object({ category: z.enum(ANALYSIS_CATEGORIES).nullable() });

const projectHistoryTool: ReviewTool = {
  definition: {
    name: "project_history",
    description:
      "Resume as últimas 10 revisões deste projeto: achados por categoria, regras do linter que mais se repetem " +
      "e, das últimas 3 revisões, os achados de IA (severidade, categoria, linha e descrição) e os títulos dos " +
      "próximos passos sugeridos. Use para saber se um problema já apareceu antes, antes de marcar um achado como " +
      "recorrente, e para não repetir próximos passos. " +
      "Não traz o código das revisões anteriores.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        // A API não aceita enum junto com type: ["string", "null"]; anyOf resolve.
        category: {
          anyOf: [{ type: "string", enum: [...ANALYSIS_CATEGORIES] }, { type: "null" }],
          description: "Filtra por categoria, ou null para todas.",
        },
      },
      required: ["category"],
      additionalProperties: false,
    },
  },
  isAvailable: ({ history }) => (history?.previousAnalyses ?? 0) > 0,
  run(input, { history }) {
    const { category } = projectHistoryInput.parse(input);
    return summarizeProjectHistory(history!.projectId, category);
  },
};

const REVIEW_TOOLS: ReviewTool[] = [findText, typeCheckTool, checkPackageTool, projectHistoryTool];

export function toolsFor(ctx: ToolContext): ReviewTool[] {
  return REVIEW_TOOLS.filter((tool) => !tool.isAvailable || tool.isAvailable(ctx));
}

// Erro de ferramenta vira tool_result com is_error: a IA lê o erro e segue; a análise não cai.
export async function runTool(
  block: Anthropic.ToolUseBlock,
  ctx: ToolContext
): Promise<Anthropic.ToolResultBlockParam> {
  try {
    const tool = toolsFor(ctx).find((candidate) => candidate.definition.name === block.name);
    if (!tool) throw new Error(`ferramenta desconhecida: ${block.name}`);
    const output = JSON.stringify(await tool.run(block.input, ctx));
    return { type: "tool_result", tool_use_id: block.id, content: output.slice(0, MAX_RESULT_CHARS) };
  } catch (err) {
    return {
      type: "tool_result",
      tool_use_id: block.id,
      content: `Erro: ${(err as Error).message}`.slice(0, MAX_RESULT_CHARS),
      is_error: true,
    };
  }
}
