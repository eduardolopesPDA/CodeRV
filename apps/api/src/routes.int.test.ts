import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { app } from "./app";
import { prisma } from "./infra/prisma/client";
import { runAiAnalysis, type AiAnalysisResult } from "./modules/analysis/ai/ai-analyzer";
import { summarizeProjectHistory } from "./modules/analysis/project-history";

// Testes de integração das rotas contra um Postgres de verdade (TEST_DATABASE_URL; ver
// test/global-setup.ts). A IA é trocada por uma resposta fixa: nada sai para a Anthropic.
// vi.hoisted: o vi.mock sobe para antes dos imports, então a resposta fixa sobe junto.
const { aiResult } = vi.hoisted(() => ({
  aiResult: {
    findings: [],
    dropped: 0,
    shortenings: [
      { title: "t", explanation: "e", before: "const a = 1;", after: "const a=1", lineStart: 1, lineEnd: 1 },
    ],
    droppedShortenings: 0,
    nextSteps: [
      { kind: "melhoria", title: "Tratar erros", rationale: "r", effort: "pequeno" },
      { kind: "funcionalidade", title: "Paginação", rationale: "r", effort: "medio" },
    ],
    droppedNextSteps: 0,
    model: "claude-haiku-5-5",
    rounds: 1,
    toolCalls: {},
    usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    costUsd: 0,
    messages: [],
  } as AiAnalysisResult,
}));
vi.mock("./modules/analysis/ai/ai-analyzer", () => ({ runAiAnalysis: vi.fn(async () => aiResult) }));

type Agent = ReturnType<typeof request.agent>;

async function signUp(): Promise<Agent> {
  const agent = request.agent(app);
  const email = `teste-${randomUUID()}@example.test`;
  await agent.post("/auth/register").send({ name: "Teste", email, password: "senha-de-teste-123" }).expect(201);
  return agent;
}

const analysisBody = { code: "const a = 1;\n", language: "javascript", depth: "RAPIDA", categories: ["bugs"] };

describe.skipIf(!process.env.TEST_DATABASE_URL)("rotas (integração)", () => {
  let dono: Agent;
  let outro: Agent;
  let projectId: string;
  let fileId: string;
  let analysisId: string;

  beforeAll(async () => {
    dono = await signUp();
    outro = await signUp();
    projectId = (await dono.post("/projects").send({ name: "Projeto do dono" }).expect(201)).body.id;
    fileId = (await dono.put(`/projects/${projectId}/files`).send({ path: "package.json", content: "{}" }).expect(200))
      .body.id;
    analysisId = (await dono.post(`/projects/${projectId}/analyses`).send(analysisBody).expect(201)).body.id;
  });

  it("cadastro com e-mail inválido devolve o erro no campo", async () => {
    const response = await request(app)
      .post("/auth/register")
      .send({ name: "x", email: "nao-e-email", password: "senha-de-teste-123" })
      .expect(400);
    expect(response.body.error.fieldErrors.email).toHaveLength(1);
  });

  it("e-mail repetido: 409 na rota, e o banco ainda devolve P2002 (adaptador pg do Prisma 7)", async () => {
    const email = `repetido-${randomUUID()}@example.test`;
    const body = { name: "x", email, password: "senha-de-teste-123" };
    await request(app).post("/auth/register").send(body).expect(201);
    const again = await request(app).post("/auth/register").send(body).expect(409);
    expect(again.body.error).toBe("EMAIL_IN_USE");
    // auth.service trata corrida de cadastro pelo código P2002: o adaptador precisa mantê-lo.
    const duplicate = prisma.user.create({ data: { email, name: "x", passwordHash: "x" } });
    await expect(duplicate).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    await expect(duplicate).rejects.toMatchObject({ code: "P2002" });
  });

  it("cadastro fechado: só e-mails da lista criam conta, e o 403 vem antes do 409", async () => {
    const permitido = `time-${randomUUID()}@example.test`;
    const jaCadastrado = `fora-${randomUUID()}@example.test`;
    await request(app)
      .post("/auth/register")
      .send({ name: "x", email: jaCadastrado, password: "senha-de-teste-123" })
      .expect(201);
    vi.stubEnv("REGISTRATION_ALLOWED_EMAILS", `outra@example.test, ${permitido.toUpperCase()}`);
    try {
      const fora = await request(app)
        .post("/auth/register")
        .send({ name: "x", email: jaCadastrado, password: "senha-de-teste-123" })
        .expect(403);
      expect(fora.body.error).toBe("REGISTRATION_CLOSED");
      await request(app)
        .post("/auth/register")
        .send({ name: "x", email: permitido, password: "senha-de-teste-123" })
        .expect(201);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("sem login, as rotas de projeto respondem 401", async () => {
    await request(app).get("/projects").expect(401);
  });

  describe("IDOR: outro usuário recebe 404 em tudo que é do dono", () => {
    it.each([
      ["GET", () => `/projects/${projectId}`],
      ["PATCH", () => `/projects/${projectId}`],
      ["GET", () => `/projects/${projectId}/files`],
      ["PUT", () => `/projects/${projectId}/files`],
      ["DELETE", () => `/projects/${projectId}/files/${fileId}`],
      ["GET", () => `/projects/${projectId}/analyses`],
      ["POST", () => `/projects/${projectId}/analyses`],
      ["GET", () => `/analyses/${analysisId}`],
    ])("%s %s", async (method, path) => {
      const body =
        method === "PUT" ? { path: "x.txt", content: "x" } : method === "POST" ? analysisBody : { context: "invasão" };
      const req = outro[method.toLowerCase() as "get" | "patch" | "put" | "delete" | "post"](path());
      await (method === "GET" || method === "DELETE" ? req : req.send(body)).expect(404);
    });

    it("e nada do dono mudou", async () => {
      const project = (await dono.get(`/projects/${projectId}`).expect(200)).body;
      expect(project.context).toBeNull();
      const files = (await dono.get(`/projects/${projectId}/files`).expect(200)).body;
      expect(files.map((f: { path: string }) => f.path)).toEqual(["package.json"]);
    });

    it("a lista de projetos do outro não mostra o projeto do dono", async () => {
      const projects = (await outro.get("/projects").expect(200)).body;
      expect(projects.map((p: { id: string }) => p.id)).not.toContain(projectId);
    });
  });

  describe("specs", () => {
    let findingAnalysisId: string;
    let specId: string;

    beforeAll(async () => {
      // Uma revisão com achado do linter (var), além das encurtações e próximos passos falsos da IA.
      const body = { ...analysisBody, code: "var a = 1;\n", categories: ["boas_praticas"] };
      findingAnalysisId = (await dono.post(`/projects/${projectId}/analyses`).send(body).expect(201)).body.id;
    });

    it("cria com os itens marcados e guarda o texto", async () => {
      const analysis = (await dono.get(`/analyses/${findingAnalysisId}`).expect(200)).body;
      const findingIds = [analysis.findings[0].id, analysis.findings[0].id];
      const created = await dono
        .post(`/analyses/${findingAnalysisId}/specs`)
        .send({ findingIds, shortenings: [0], nextSteps: [1] })
        .expect(201);
      specId = created.body.id;
      expect(created.body.itemCount).toBe(3);
      expect(created.body.content).toContain("Paginação");
      expect(created.body.content).not.toContain("Tratar erros");
      expect((await dono.get(`/specs/${specId}`).expect(200)).body.content).toBe(created.body.content);
    });

    it("guarda o título escolhido e recusa acima de 100 caracteres", async () => {
      const url = `/analyses/${findingAnalysisId}/specs`;
      const named = await dono
        .post(url)
        .send({ nextSteps: [0], title: " Ajustes do login " })
        .expect(201);
      expect(named.body.title).toBe("Ajustes do login");
      const tooLong = await dono
        .post(url)
        .send({ nextSteps: [0], title: "a".repeat(101) })
        .expect(400);
      expect(tooLong.body.error.fieldErrors.title).toHaveLength(1);
      await dono.delete(`/specs/${named.body.id}`).expect(204);
    });

    it("lista na revisão, no projeto (sem o texto) e conta no histórico", async () => {
      expect((await dono.get(`/analyses/${findingAnalysisId}/specs`).expect(200)).body).toHaveLength(1);
      const inProject = (await dono.get(`/projects/${projectId}/specs`).expect(200)).body;
      expect(inProject).toHaveLength(1);
      expect(inProject[0]).not.toHaveProperty("content");
      expect(inProject[0].analysisId).toBe(findingAnalysisId);
      const history = (await dono.get(`/projects/${projectId}/analyses`).expect(200)).body;
      expect(history.find((item: { id: string }) => item.id === findingAnalysisId).specCount).toBe(1);
    });

    it.each([{}, { findingIds: ["nao-existe"] }, { shortenings: [9] }, { nextSteps: [2] }])(
      "recusa a seleção %j",
      async (body) => {
        const response = await dono.post(`/analyses/${findingAnalysisId}/specs`).send(body).expect(400);
        expect(response.body.error).toBe("INVALID_SPEC_ITEMS");
      }
    );

    it("renomeia no título e no cabeçalho do texto, sem mudar o resto", async () => {
      const before = (await dono.get(`/specs/${specId}`).expect(200)).body;
      const renamed = (await dono.patch(`/specs/${specId}`).send({ title: " Novo nome " }).expect(200)).body;
      expect(renamed.title).toBe("Novo nome");
      expect(renamed.content.split("\n")[0]).toBe("# Spec: Novo nome — Projeto do dono");
      expect(renamed.content.split("\n").slice(1)).toEqual(before.content.split("\n").slice(1));
      await dono.patch(`/specs/${specId}`).send({ title: "   " }).expect(400);
      await dono
        .patch(`/specs/${specId}`)
        .send({ title: "a".repeat(101) })
        .expect(400);
      await outro.patch(`/specs/${specId}`).send({ title: "invasão" }).expect(404);
      expect((await dono.get(`/specs/${specId}`).expect(200)).body.title).toBe("Novo nome");
    });

    it("outro usuário recebe 404 em todas as rotas de spec", async () => {
      await outro
        .post(`/analyses/${findingAnalysisId}/specs`)
        .send({ nextSteps: [0] })
        .expect(404);
      await outro.get(`/analyses/${findingAnalysisId}/specs`).expect(404);
      await outro.get(`/projects/${projectId}/specs`).expect(404);
      await outro.get(`/specs/${specId}`).expect(404);
      await outro.delete(`/specs/${specId}`).expect(404);
      await dono.get(`/specs/${specId}`).expect(200);
    });

    it("gravações simultâneas não passam de 20 por revisão", async () => {
      const responses = await Promise.all(
        Array.from({ length: 25 }, () => dono.post(`/analyses/${findingAnalysisId}/specs`).send({ nextSteps: [0] }))
      );
      expect(responses.filter((response) => response.status === 201)).toHaveLength(19);
      expect(responses.filter((response) => response.body.error === "SPEC_LIMIT")).toHaveLength(6);
    });

    it("o dono exclui", async () => {
      await dono.delete(`/specs/${specId}`).expect(204);
      await dono.get(`/specs/${specId}`).expect(404);
    });
  });

  describe("limites do contexto e dos arquivos-chave", () => {
    it("nome acima de 100, nome em branco e descrição acima de 500 caracteres são recusados", async () => {
      const longName = await dono
        .post("/projects")
        .send({ name: "x".repeat(101) })
        .expect(400);
      expect(longName.body.error.fieldErrors.name).toEqual(["O nome pode ter até 100 caracteres."]);
      const blank = await dono.post("/projects").send({ name: "   " }).expect(400);
      expect(blank.body.error.fieldErrors.name).toEqual(["Dê um nome ao projeto."]);
      await dono
        .patch(`/projects/${projectId}`)
        .send({ description: "x".repeat(501) })
        .expect(400);
      await dono
        .post("/projects")
        .send({ name: "x".repeat(100), description: "x".repeat(500) })
        .expect(201);
    });

    it("contexto acima de 4.000 caracteres é recusado, no formato de erro que o front lê", async () => {
      const response = await dono
        .patch(`/projects/${projectId}`)
        .send({ context: "x".repeat(4001) })
        .expect(400);
      // apps/web/src/lib/api/client.ts lê error.fieldErrors[campo][0].
      expect(response.body.error.fieldErrors.context).toEqual(["O contexto pode ter até 4.000 caracteres."]);
      await dono
        .patch(`/projects/${projectId}`)
        .send({ context: "x".repeat(4000) })
        .expect(200);
    });

    it("arquivo acima de 15.000 caracteres é recusado", async () => {
      await dono
        .put(`/projects/${projectId}/files`)
        .send({ path: "grande.txt", content: "x".repeat(15_001) })
        .expect(400);
    });

    it("gravar no mesmo caminho substitui, sem duplicar", async () => {
      await dono.put(`/projects/${projectId}/files`).send({ path: "package.json", content: '{"a":1}' }).expect(200);
      const files = (await dono.get(`/projects/${projectId}/files`).expect(200)).body;
      expect(files).toHaveLength(1);
      expect(files[0].content).toBe('{"a":1}');
    });

    it("total acima de 40.000 caracteres e 6º arquivo são recusados", async () => {
      const id = (await dono.post("/projects").send({ name: "Limites" }).expect(201)).body.id;
      for (const n of [1, 2]) {
        await dono
          .put(`/projects/${id}/files`)
          .send({ path: `f${n}.txt`, content: "x".repeat(14_000) })
          .expect(200);
      }
      const total = await dono
        .put(`/projects/${id}/files`)
        .send({ path: "f3.txt", content: "x".repeat(14_000) })
        .expect(400);
      expect(total.body.error).toBe("PROJECT_FILES_LIMIT");

      for (const n of [3, 4, 5]) {
        await dono
          .put(`/projects/${id}/files`)
          .send({ path: `p${n}.txt`, content: "ok" })
          .expect(200);
      }
      const sixth = await dono.put(`/projects/${id}/files`).send({ path: "p6.txt", content: "ok" }).expect(400);
      expect(sixth.body.error).toBe("PROJECT_FILES_LIMIT");
    });

    it("gravações simultâneas não furam o limite de arquivos", async () => {
      const id = (await dono.post("/projects").send({ name: "Corrida" }).expect(201)).body.id;
      const responses = await Promise.all(
        Array.from({ length: 10 }, (_, n) =>
          dono.put(`/projects/${id}/files`).send({ path: `c${n}.txt`, content: "ok" })
        )
      );
      expect(responses.map((r) => r.status).sort()).toEqual([...Array(5).fill(200), ...Array(5).fill(400)]);
      const files = (await dono.get(`/projects/${id}/files`).expect(200)).body;
      expect(files).toHaveLength(5);
    });
  });

  describe("Express 5 e limites de uso", () => {
    it("JSON malformado vira 400 INVALID_JSON, não 500", async () => {
      const response = await dono
        .post(`/projects/${projectId}/analyses`)
        .set("Content-Type", "application/json")
        .send('{"code": "x",')
        .expect(400);
      expect(response.body).toEqual({ error: "INVALID_JSON" });
    });

    it("corpo acima de 1 MB vira 413 PAYLOAD_TOO_LARGE", async () => {
      const response = await dono
        .patch(`/projects/${projectId}`)
        .send({ context: "x".repeat(1_100_000) })
        .expect(413);
      expect(response.body).toEqual({ error: "PAYLOAD_TOO_LARGE" });
    });

    it("aceita os 50 mil caracteres da análise mesmo quando passam de 100 KB em bytes", async () => {
      await dono
        .post(`/projects/${projectId}/analyses`)
        .send({ ...analysisBody, code: "€".repeat(50_000) })
        .expect(201);
    });

    it("erro inesperado num handler async vira 500 no handler global, sem derrubar a API", async () => {
      vi.mocked(runAiAnalysis).mockRejectedValueOnce(new Error("falha inesperada"));
      const response = await dono.post(`/projects/${projectId}/analyses`).send(analysisBody).expect(500);
      expect(response.body).toEqual({ error: "INTERNAL_SERVER_ERROR" });
      await dono.get(`/projects/${projectId}`).expect(200);
    });

    it("o 11º login errado em 15 minutos recebe 429, mesmo com a senha certa", async () => {
      const email = `alvo-${randomUUID()}@example.test`;
      await request(app)
        .post("/auth/register")
        .send({ name: "Alvo", email, password: "senha-de-teste-123" })
        .expect(201);
      for (let n = 0; n < 10; n++) {
        await request(app)
          .post("/auth/login")
          .send({ email, password: `chute-${n}` })
          .expect(401);
      }
      const blocked = await request(app)
        .post("/auth/login")
        .send({ email, password: "senha-de-teste-123" })
        .expect(429);
      expect(blocked.body).toEqual({ error: "TOO_MANY_LOGIN_ATTEMPTS" });
      // O limite é por e-mail: outra conta do mesmo IP continua entrando.
      const other = `outro-${randomUUID()}@example.test`;
      await request(app).post("/auth/register").send({ name: "Outro", email: other, password: "senha-de-teste-123" });
      await request(app).post("/auth/login").send({ email: other, password: "senha-de-teste-123" }).expect(200);
    });

    it("a 16ª análise em 15 minutos recebe 429, por usuário", async () => {
      const apressado = await signUp();
      const id = (await apressado.post("/projects").send({ name: "Pressa" }).expect(201)).body.id;
      for (let n = 0; n < 15; n++) {
        await apressado.post(`/projects/${id}/analyses`).send(analysisBody).expect(201);
      }
      const blocked = await apressado.post(`/projects/${id}/analyses`).send(analysisBody).expect(429);
      expect(blocked.body).toEqual({ error: "TOO_MANY_AI_REQUESTS" });
      // O limite é por usuário: o dono continua analisando.
      await dono.post(`/projects/${projectId}/analyses`).send(analysisBody).expect(201);
    });

    it("requisições inválidas ou para projeto alheio não gastam a cota", async () => {
      const curioso = await signUp();
      const id = (await curioso.post("/projects").send({ name: "Cota" }).expect(201)).body.id;
      for (let n = 0; n < 20; n++) {
        await curioso
          .post(`/projects/${id}/analyses`)
          .send({ ...analysisBody, categories: [] })
          .expect(400);
        await curioso.post(`/projects/${projectId}/analyses`).send(analysisBody).expect(404);
      }
      await curioso.post(`/projects/${id}/analyses`).send(analysisBody).expect(201);
    });
  });

  describe("categorias", () => {
    it("achados do linter só aparecem nas categorias pedidas", async () => {
      const code = "console.log(naoDefinida);\n"; // no-undef: categoria bugs
      const soSeguranca = await dono
        .post(`/projects/${projectId}/analyses`)
        .send({ ...analysisBody, code, categories: ["seguranca"] })
        .expect(201);
      expect(soSeguranca.body.findings).toEqual([]);
      expect(soSeguranca.body.categoriesWithNoFindings).toEqual(["seguranca"]);

      const comBugs = await dono
        .post(`/projects/${projectId}/analyses`)
        .send({ ...analysisBody, code, categories: ["bugs"] })
        .expect(201);
      expect(comBugs.body.findings).toEqual([expect.objectContaining({ category: "bugs", source: "STATIC_ANALYSIS" })]);
    });
  });

  describe("encurtações", () => {
    it("pedidas: ficam salvas com a análise", async () => {
      const analysis = (await dono.get(`/analyses/${analysisId}`).expect(200)).body;
      expect(analysis.shortenings).toEqual([expect.objectContaining({ lineStart: 1, lineEnd: 1 })]);
    });

    it("desligadas: a análise guarda null", async () => {
      const created = await dono
        .post(`/projects/${projectId}/analyses`)
        .send({ ...analysisBody, shortenings: false })
        .expect(201);
      const analysis = (await dono.get(`/analyses/${created.body.id}`).expect(200)).body;
      expect(analysis.shortenings).toBeNull();
    });
  });

  describe("próximos passos", () => {
    it("pedidos: ficam salvos com a análise, na ordem da IA", async () => {
      const analysis = (await dono.get(`/analyses/${analysisId}`).expect(200)).body;
      expect(analysis.nextSteps.map((step: { title: string }) => step.title)).toEqual(["Tratar erros", "Paginação"]);
    });

    it("project_history devolve os títulos, para a IA não repetir sugestões", async () => {
      const history = await summarizeProjectHistory(projectId, null);
      expect(history.recentAnalyses[0].nextSteps).toEqual(["Tratar erros", "Paginação"]);
    });

    it("desligados: a análise guarda null", async () => {
      const created = await dono
        .post(`/projects/${projectId}/analyses`)
        .send({ ...analysisBody, nextSteps: false })
        .expect(201);
      const analysis = (await dono.get(`/analyses/${created.body.id}`).expect(200)).body;
      expect(analysis.nextSteps).toBeNull();
    });
  });
});
