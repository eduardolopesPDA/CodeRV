import type Anthropic from "@anthropic-ai/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { runTool, toolsFor, type ToolContext } from "./tools";

vi.mock("../project-history", () => ({ summarizeProjectHistory: vi.fn(async () => ({ analysesSummarized: 2 })) }));

const names = (ctx: ToolContext) => toolsFor(ctx).map((tool) => tool.definition.name);
const ctx = (language: string, previousAnalyses = 0): ToolContext => ({
  code: "const a = 1;\nconst b = a + 1;\n",
  language,
  history: { projectId: "p1", previousAnalyses },
});
const call = (name: string, input: unknown) =>
  ({ type: "tool_use", id: "t1", name, input }) as unknown as Anthropic.ToolUseBlock;

describe("toolsFor", () => {
  it("oferece type_check só em TS/JS e check_package só em JS/TS/Python", () => {
    expect(names(ctx("typescript"))).toEqual(["find_text", "type_check", "check_package"]);
    expect(names(ctx("python"))).toEqual(["find_text", "check_package"]);
    expect(names(ctx("go"))).toEqual(["find_text"]);
  });

  it("oferece project_history só quando o projeto já tem revisões", () => {
    expect(names(ctx("go", 0))).not.toContain("project_history");
    expect(names(ctx("go", 3))).toContain("project_history");
    expect(names({ ...ctx("go"), history: null })).not.toContain("project_history");
  });
});

describe("runTool", () => {
  beforeEach(() => vi.clearAllMocks());

  it("find_text devolve as linhas onde o texto aparece", async () => {
    const result = await runTool(call("find_text", { query: "a" }), ctx("go"));
    expect(JSON.parse(result.content as string)).toEqual({
      total: 2,
      hits: [
        { line: 1, text: "const a = 1;" },
        { line: 2, text: "const b = a + 1;" },
      ],
    });
  });

  it("ferramenta desconhecida ou não oferecida vira is_error, sem derrubar a análise", async () => {
    const unknown = await runTool(call("rm_rf", {}), ctx("go"));
    expect(unknown).toMatchObject({ is_error: true });
    const notOffered = await runTool(call("type_check", { code: null }), ctx("go"));
    expect(notOffered).toMatchObject({ is_error: true });
  });

  it("entrada inválida vira is_error", async () => {
    const result = await runTool(
      call("check_package", { ecosystem: "npm", name: "x", version: "^1.0.0" }),
      ctx("javascript")
    );
    expect(result.is_error).toBe(true);
    expect(result.content).toContain("versão exata");
  });

  it("trunca resultados longos em 4.000 caracteres", async () => {
    const big = { ...ctx("go"), code: Array.from({ length: 20 }, () => "x".repeat(500)).join("\n") };
    const result = await runTool(call("find_text", { query: "x" }), big);
    expect((result.content as string).length).toBe(4000);
  });
});
