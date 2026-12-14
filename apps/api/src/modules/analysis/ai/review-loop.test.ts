import { beforeEach, describe, expect, it, vi } from "vitest";
import { AiRefusalError, AiTruncatedError } from "./llm-client";
import { runReviewLoop, type ReviewLoopInput } from "./review-loop";

// Cliente falso: devolve as respostas da fila, na ordem, e guarda uma cópia de cada pedido
// (o loop continua mexendo no array de mensagens depois da chamada).
const replies: unknown[] = [];
const requests: Record<string, unknown>[] = [];
const fakeClient = {
  messages: {
    create: vi.fn(async (params: Record<string, unknown>) => {
      // Só as mensagens: o output_config.format carrega uma função de parse, que não se copia.
      requests.push({ ...params, messages: structuredClone(params.messages) });
      const next = replies.shift();
      if (!next) throw new Error("o teste não preparou resposta para esta chamada");
      return next;
    }),
  },
};

vi.mock("./llm-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./llm-client")>()),
  getClient: () => fakeClient,
}));
vi.mock("../project-history", () => ({ summarizeProjectHistory: vi.fn(async () => ({ analysesSummarized: 1 })) }));

const usage = { input_tokens: 100, output_tokens: 10, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const reply = (content: unknown[], stop_reason = "end_turn") => ({
  model: "claude-haiku-5-5",
  usage,
  stop_reason,
  content,
});
const toolUse = (id: string, name: string, input: unknown) => ({ type: "tool_use", id, name, input });
const finalJson = (findings: unknown[], shortenings: unknown[] = [], nextSteps: unknown[] = []) =>
  reply([{ type: "text", text: JSON.stringify({ findings, shortenings, nextSteps }) }]);
const finding = (line: number, snippet: string, extra: Record<string, unknown> = {}) => ({
  category: "bugs",
  severity: "MEDIA",
  line,
  snippet,
  description: "d",
  suggestion: null,
  recurring: false,
  ...extra,
});

const code = "const a = 1;\nconst b = a / 0;\n";
const input = (overrides: Partial<ReviewLoopInput> = {}): ReviewLoopInput => ({
  system: [{ type: "text", text: "sistema" }],
  user: "usuário",
  code,
  language: "typescript",
  history: null,
  effort: "medium",
  maxRounds: 4,
  ...overrides,
});

beforeEach(() => {
  replies.length = 0;
  requests.length = 0;
  fakeClient.messages.create.mockClear();
});

describe("runReviewLoop", () => {
  it("roda as ferramentas pedidas e devolve todos os resultados numa única mensagem", async () => {
    replies.push(
      reply([toolUse("t1", "find_text", { query: "a" }), toolUse("t2", "find_text", { query: "b" })], "tool_use"),
      finalJson([finding(2, "const b = a / 0;")])
    );
    const result = await runReviewLoop(input());

    expect(result.rounds).toBe(2);
    expect(result.toolCalls).toEqual({ find_text: 2 });
    expect(result.findings).toEqual([expect.objectContaining({ line: 2, lineCorrected: false })]);
    const toolResults = (requests[1].messages as { role: string; content: unknown }[]).at(-1)!;
    expect(toolResults.role).toBe("user");
    expect(toolResults.content).toHaveLength(2);
    expect(result.usage.input_tokens).toBe(200);
  });

  it("na última rodada desliga as ferramentas (tool_choice none)", async () => {
    replies.push(finalJson([]));
    await runReviewLoop(input({ maxRounds: 1 }));
    expect(requests[0].tool_choice).toEqual({ type: "none" });
  });

  it("manda uma rodada de correção quando um achado não ancora, e só uma", async () => {
    replies.push(finalJson([finding(2, "trecho que não existe")]), finalJson([finding(2, "ainda não existe")]));
    const result = await runReviewLoop(input());

    expect(requests).toHaveLength(2);
    const correction = (requests[1].messages as { content: unknown }[]).at(-1)!.content as string;
    expect(correction).toContain("rejeitou 1 achado");
    expect(result.findings).toEqual([]);
    expect(result.dropped).toBe(1);
  });

  it("força recurring para false quando project_history não foi consultada", async () => {
    replies.push(finalJson([finding(2, "const b = a / 0;", { recurring: true })]));
    const result = await runReviewLoop(input());
    expect(result.findings[0].recurring).toBe(false);
  });

  it("mantém recurring quando project_history foi consultada", async () => {
    replies.push(
      reply([toolUse("t1", "project_history", { category: null })], "tool_use"),
      finalJson([finding(2, "const b = a / 0;", { recurring: true })])
    );
    const result = await runReviewLoop(input({ history: { projectId: "p1", previousAnalyses: 2 } }));
    expect(result.findings[0].recurring).toBe(true);
  });

  it("devolve as encurtações como vieram (a validação é de quem chama)", async () => {
    const shortening = { title: "t", explanation: "e", before: "x", after: "y" };
    replies.push(finalJson([], [shortening]));
    expect((await runReviewLoop(input())).shortenings).toEqual([shortening]);
  });

  it("devolve os próximos passos como vieram (a validação é de quem chama)", async () => {
    const step = { kind: "melhoria", title: "t", rationale: "r", effort: "pequeno" };
    replies.push(finalJson([], [], [step]));
    expect((await runReviewLoop(input())).nextSteps).toEqual([step]);
  });

  it("recusa vira AiRefusalError e corte por tokens vira AiTruncatedError", async () => {
    replies.push(reply([], "refusal"));
    await expect(runReviewLoop(input())).rejects.toBeInstanceOf(AiRefusalError);
    replies.push(reply([{ type: "text", text: "{" }], "max_tokens"));
    await expect(runReviewLoop(input())).rejects.toBeInstanceOf(AiTruncatedError);
  });

  it("JSON fora do formato vira erro claro", async () => {
    replies.push(reply([{ type: "text", text: '{"findings": "nada"}' }]));
    await expect(runReviewLoop(input())).rejects.toThrow("não corresponde ao formato esperado");
  });
});
