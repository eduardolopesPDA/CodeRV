import type Anthropic from "@anthropic-ai/sdk";
import { anchorFindings, AnchoredFinding, RejectedFinding } from "./anchor";
import {
  AiRefusalError,
  AiTruncatedError,
  ANALYSIS_DEADLINE_MS,
  Effort,
  getClient,
  MODEL,
  TokenUsage,
} from "./llm-client";
import { estimateCostUsd } from "./pricing";
import { AI_OUTPUT_FORMAT, AiAnalysisResponse, aiAnalysisResponseSchema, AiNextStep, AiShortening } from "./schema";
import { runTool, ToolContext, toolsFor } from "./tools";

// Loop de revisão (docs/specs/coderv-com-claude.md, §6.3): a IA chama as ferramentas
// quando quer, até `maxRounds` chamadas à API. Na última rodada as ferramentas são
// desligadas (tool_choice "none") para forçar a resposta final em JSON. A conversa só
// cresce: nada anterior é editado, o que mantém válidos os blocos de pensamento.

export interface ReviewLoopInput {
  system: Anthropic.TextBlockParam[];
  user: string;
  code: string;
  language: string;
  history: ToolContext["history"];
  effort: Effort;
  maxRounds: number;
}

export interface ReviewLoopResult {
  findings: AnchoredFinding[];
  // Achados descartados por não ancorarem no código, mesmo depois da correção.
  dropped: number;
  // Encurtações como a IA mandou; a validação (ai/shortenings.ts) fica com quem chama.
  shortenings: AiShortening[];
  // Próximos passos como a IA mandou; a validação (ai/next-steps.ts) fica com quem chama.
  nextSteps: AiNextStep[];
  model: string;
  rounds: number;
  toolCalls: Record<string, number>;
  usage: TokenUsage;
  // Soma do custo de cada chamada; null se algum modelo não tiver preço cadastrado.
  costUsd: number | null;
  // Histórico completo, para o eval registrar a conversa.
  messages: Anthropic.MessageParam[];
}

function addUsage(total: TokenUsage, usage: Anthropic.Usage): TokenUsage {
  return {
    input_tokens: total.input_tokens + usage.input_tokens,
    output_tokens: total.output_tokens + usage.output_tokens,
    cache_read_input_tokens: total.cache_read_input_tokens + (usage.cache_read_input_tokens ?? 0),
    cache_creation_input_tokens: total.cache_creation_input_tokens + (usage.cache_creation_input_tokens ?? 0),
  };
}

function parseResponse(text: string): AiAnalysisResponse {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (err) {
    throw new Error(`Resposta da LLM não é um JSON válido: ${(err as Error).message}`);
  }
  const result = aiAnalysisResponseSchema.safeParse(json);
  if (!result.success) {
    throw new Error(`Resposta da LLM não corresponde ao formato esperado: ${result.error.message}`);
  }
  return result.data;
}

function correctionMessage(rejected: RejectedFinding[]): string {
  const items = rejected
    .map(({ finding, reason }) => `- achado da linha ${finding.line} (${finding.category}): ${reason}`)
    .join("\n");
  return (
    `A validação rejeitou ${rejected.length} achado(s) porque o trecho citado não confere com o código:\n${items}\n\n` +
    "Reenvie a resposta JSON completa. Corrija a linha e o snippet desses achados (use find_text se precisar) " +
    "ou remova-os se não conseguir apontá-los no código."
  );
}

export async function runReviewLoop(input: ReviewLoopInput): Promise<ReviewLoopResult> {
  const client = getClient();
  const signal = AbortSignal.timeout(ANALYSIS_DEADLINE_MS);
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: input.user }];
  const toolContext: ToolContext = { code: input.code, language: input.language, history: input.history };
  const tools = toolsFor(toolContext).map((tool) => tool.definition);
  const toolCalls: Record<string, number> = {};
  let usage: TokenUsage = {
    input_tokens: 0,
    output_tokens: 0,
    cache_read_input_tokens: 0,
    cache_creation_input_tokens: 0,
  };
  let costUsd: number | null = 0;
  let model = MODEL;
  let correctionSent = false;

  for (let round = 1; round <= input.maxRounds; round++) {
    const lastRound = round === input.maxRounds;
    const response = await client.messages.create(
      {
        model: MODEL,
        max_tokens: 16000,
        system: input.system,
        tools,
        tool_choice: { type: lastRound ? "none" : "auto" },
        messages,
        output_config: { effort: input.effort, format: AI_OUTPUT_FORMAT },
      },
      { signal }
    );

    model = response.model;
    usage = addUsage(usage, response.usage);
    const callCost = estimateCostUsd(response.model, response.usage);
    costUsd = costUsd === null || callCost === null ? null : costUsd + callCost;

    if (response.stop_reason === "refusal") throw new AiRefusalError("A IA recusou a análise deste código");
    if (response.stop_reason === "max_tokens") {
      throw new AiTruncatedError("A resposta da IA foi cortada no limite de tokens");
    }

    messages.push({ role: "assistant", content: response.content });

    const toolUses = response.content.filter((block): block is Anthropic.ToolUseBlock => block.type === "tool_use");
    if (toolUses.length > 0) {
      for (const block of toolUses) toolCalls[block.name] = (toolCalls[block.name] ?? 0) + 1;
      // Todas as respostas das ferramentas da rodada voltam numa única mensagem.
      const results = await Promise.all(toolUses.map((block) => runTool(block, toolContext)));
      messages.push({ role: "user", content: results });
      continue;
    }

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");
    if (!text) throw new Error(`Resposta da LLM sem texto (stop_reason: ${response.stop_reason})`);

    // "Recorrente" sem ter olhado o histórico é palpite: vira false (§7.2).
    const consultedHistory = Boolean(toolCalls.project_history);
    const parsed = parseResponse(text);
    const findings = parsed.findings.map((finding) => ({
      ...finding,
      recurring: finding.recurring && consultedHistory,
    }));
    const { accepted, rejected } = anchorFindings(input.code, findings);
    if (rejected.length > 0 && !correctionSent && !lastRound) {
      correctionSent = true;
      messages.push({ role: "user", content: correctionMessage(rejected) });
      continue;
    }

    return {
      findings: accepted,
      dropped: rejected.length,
      shortenings: parsed.shortenings,
      nextSteps: parsed.nextSteps,
      model,
      rounds: round,
      toolCalls,
      usage,
      costUsd,
      messages,
    };
  }

  // Inalcançável na prática: a última rodada desliga as ferramentas e exige a resposta final.
  throw new Error("A IA não entregou uma resposta final dentro do limite de rodadas");
}
