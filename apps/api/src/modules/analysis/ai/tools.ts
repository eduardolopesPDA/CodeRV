import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod/v4";

// Ferramentas que a IA pode chamar durante a revisão (docs/specs/coderv-com-claude.md, §8).
// Rodam no nosso servidor, sobre o código da análise; nada sai daqui.

export interface ToolContext {
  code: string;
}

interface ReviewTool {
  definition: Anthropic.Tool;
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

export const REVIEW_TOOLS: ReviewTool[] = [findText];

// Erro de ferramenta vira tool_result com is_error: a IA lê o erro e segue; a análise não cai.
export async function runTool(block: Anthropic.ToolUseBlock, ctx: ToolContext): Promise<Anthropic.ToolResultBlockParam> {
  try {
    const tool = REVIEW_TOOLS.find((candidate) => candidate.definition.name === block.name);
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
