# CLAUDE.md

Este arquivo orienta o Claude Code (claude.ai/code) ao trabalhar com código neste repositório.

## O que é este projeto

CodeRV (nome interno `code-reviewer`) é um revisor de código **simples**: o usuário cria projetos, cola um trecho de código, escolhe linguagem, profundidade e categorias e recebe achados com severidade, categoria, linha, descrição e sugestão. Combina **análise estática** (ESLint/Ruff) com **análise por IA**, e cada revisão fica salva no histórico do projeto.

O projeto já teve regras de negócio, times, contexto permanente e esclarecimentos bloqueantes — tudo isso foi removido de propósito em 2026-11-23 (ver `NOTES.md`). Não reintroduzir sem pedido explícito.

## Comandos

Rodar a partir da raiz do repositório, exceto quando indicado.

```bash
npm install
docker compose up -d              # sobe o Postgres (precisa do Docker Desktop aberto)
cd apps/api && npx prisma migrate dev   # só na primeira vez / após mudar prisma/schema.prisma

npm run dev:api                   # API em http://localhost:3333
npm run dev:web                   # frontend em http://localhost:5173
```

Comandos por workspace (rodar dentro de `apps/api` ou `apps/web`, ou via `--workspace=`):
- `npm run build` — `apps/api`: `tsc -p tsconfig.json`; `apps/web`: `tsc -b && vite build`
- `apps/api`: `npm run prisma:generate`, `npm run prisma:migrate`
- `apps/web`: `npm run preview`, `npm run typecheck`

Validação (na raiz; é o que o CI roda, ver `.github/workflows/ci.yml`):
- `npm run lint` — ESLint (configuração plana em `eslint.config.mjs`, só regras que pegam bug)
- `npm run format` / `npm run format:check` — Prettier (120 colunas na API, 80 no front; ignora `.md`, os casos do eval, o runner do eval, migrações e `.claude/`)
- `npm test` — Vitest nos dois workspaces. Os testes de integração da API (`apps/api/src/routes.int.test.ts`) só rodam com `TEST_DATABASE_URL` apontando para um banco terminado em `_test` (ver `apps/api/.env.example`); eles esvaziam esse banco. Nenhum teste chama a Anthropic: a IA é falsa nos testes e a chave é apagada em `apps/api/test/setup-env.ts`.
- `npm run build --workspace=apps/api` e `--workspace=apps/web`

**Publicação**: um projeto só na Vercel, a partir da raiz (`vercel.json`, `scripts/vercel-build.sh`, passo a passo no README). O front sai de `apps/web/dist` e a API roda como função em `/api` (`api/index.ts` → `apps/api/src/vercel.ts`, que monta o `app` sob `/api` e força `NODE_ENV=production`). Front e API precisam ficar no mesmo endereço: o cookie de sessão é `SameSite=Lax` e não iria entre dois `*.vercel.app`. Banco Neon (`DATABASE_URL` com pooler para a API, `DATABASE_URL_UNPOOLED` para as migrações, que só rodam no deploy de produção). O `server.ts` continua sendo a entrada do dev; ao criar rota nova, nada muda na Vercel. Se a API passar a ler outro arquivo do disco em tempo de execução (como os `lib.*.d.ts` do `type_check`), inclua-o em `includeFiles` no `vercel.json`.

**Fluxo**: cada mudança num branch, com PR para a `main`; o CI (segredos, lint, api, web, auditoria) precisa passar. O eval da revisão roda só manualmente (`.github/workflows/eval.yml`) ou na máquina local, e `--approve-harness` é sempre do dono do repositório.

`apps/api/.env` precisa ser criado a partir de `apps/api/.env.example`, preenchendo `DATABASE_URL`, `JWT_SECRET`, `WEB_ORIGIN` e `ANTHROPIC_API_KEY` (chave da API da Anthropic, criada em platform.claude.com; a conta precisa de créditos). Nunca cole chaves de API no chat/código — edite o `.env` diretamente.

**Cuidados conhecidos**:
- Reiniciar os servidores de dev várias vezes seguidas pode deixar processos `node.exe` "zumbis" presos em portas antigas (`EADDRINUSE` silencioso). Se a API ou o front parecerem estar rodando código antigo, mate os processos `node.exe` órfãos e suba tudo de novo.
- No Windows, `prisma generate` falha com `EPERM` se uma API estiver rodando (ela segura o engine do Prisma). Pare a API antes.
- O npm 11 pede aprovação explícita de scripts de instalação (`allowScripts` no `package.json` da raiz, por versão). Ao atualizar `bcrypt`, `prisma` ou `esbuild`, aprove a versão nova com `npm install-scripts approve <pacote>` e tire a antiga.
- O analisador de Python precisa do binário `ruff` no PATH (o CI instala com `pipx install ruff`); sem ele, os achados estáticos de Python somem em silêncio.
- `npm ci` apaga o `node_modules`: no Windows, pare os servidores de dev antes (eles seguram binários nativos), e rode `npx prisma generate` em `apps/api` depois.
- `prisma migrate dev` não roda em terminal não interativo; nesse caso gere o SQL com `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` (Prisma 7; os parâmetros antigos `--from-schema-datasource`/`--to-schema-datamodel` não existem mais), salve em `prisma/migrations/<timestamp>_<nome>/migration.sql` e aplique com `prisma migrate deploy`. Revise o SQL gerado: colunas `NOT NULL` novas em tabelas com dados precisam de backfill escrito à mão.
- **Prisma 7**: a URL do banco fica em `apps/api/prisma.config.ts` (CLI, com `dotenv`, porque o Prisma 7 não lê o `.env` sozinho) e no adaptador `@prisma/adapter-pg` em `src/infra/prisma/client.ts` (aplicação; `createPrismaClient(url)` também é usado pelos testes). O gerador continua `prisma-client-js`, com import de `@prisma/client`, porque a API é CommonJS; ele está descontinuado e vai precisar virar `prisma-client` (com `output`) numa versão futura.

## Arquitetura

Monorepo via npm workspaces: `apps/api` (Express + TypeScript) e `apps/web` (React + Vite + Tailwind). Não há pacote de tipos compartilhados — cada app mantém os seus (`apps/web/src/lib/api/types.ts`).

### Módulos do backend (`apps/api/src/modules/*`)

Cada módulo segue o par `*.routes.ts` + `*.service.ts` (routes cuidam de HTTP/validação com Zod, services concentram a lógica). Módulos: `auth`, `projects`, `analysis`. `app.ts` monta o Express (usado também pelos testes com supertest) e `server.ts` só sobe a porta. Infra transversal fica em `apps/api/src/infra` (`error-handler.ts` — handler global; o Express 5 já repassa a ele os erros de handlers `async`; `prisma/client.ts`, PrismaClient com o adaptador do Postgres).

- **auth**: registro/login/logout/me. Senha com bcrypt; JWT guardado em **cookie httpOnly** (não em localStorage — foi uma migração deliberada por segurança, não reverter). `GET /auth/me` responde `{ user }`. Login limitado a 10 tentativas erradas por IP e e-mail a cada 15 min e cadastro a 10 por IP por hora (`AUTH_LOGIN_LIMIT`, `AUTH_REGISTER_HOURLY_LIMIT`); login de e-mail inexistente roda o bcrypt contra um hash fictício para não revelar, pelo tempo, quais e-mails têm conta. Atrás de proxy reverso, defina `TRUST_PROXY`, senão os limites por IP valem para todos juntos. Quem pode se cadastrar vem de `REGISTRATION_ALLOWED_EMAILS` (`registration-policy.ts`; lista de e-mails ou `*`): sem a variável, o cadastro fica aberto fora de produção e fechado em produção, e a checagem vem antes da busca do e-mail (403 `REGISTRATION_CLOSED`). O CORS aceita só as origens de `WEB_ORIGIN` (lista separada por vírgula, `infra/allowed-origins.ts`); sem ela, só `http://localhost:5173`, e em produção a API não sobe. Por isso o Vite usa `strictPort`.
- **projects**: projetos pertencem direto a um usuário (`Project.userId`). Têm `name` (até 100 caracteres), `description` (até 500) e o contexto enviado à IA: `context` (até 4.000 caracteres, no `PATCH /projects/:id`) e arquivos-chave (`ProjectFile`, em `GET/PUT /projects/:id/files` e `DELETE /projects/:id/files/:fileId`; até 5 arquivos, 15.000 caracteres cada, 40.000 no total, validados no service, que trava a linha do projeto com `SELECT ... FOR UPDATE` para os limites valerem com gravações simultâneas). Rotas com `:id` de projeto passam pelo middleware `requireOwnedProject` (`project-access.ts`), que põe o projeto em `req.project`.
- **analysis**: orquestra a revisão (ver abaixo).

### Pipeline de análise (`apps/api/src/modules/analysis`)

- `analyzers/analyzer.interface.ts` define o contrato `Analyzer`; `eslint.analyzer.ts` (só `javascript`, via a própria API do ESLint) e `ruff.analyzer.ts` (`python`, via subprocess) o implementam e devolvem `line` numérico. Analisadores devem degradar graciosamente se a ferramenta/binário não estiver instalado — não transformar isso em falha dura.
- `ai/` contém a integração com o Claude (`claude-haiku-5-5`, SDK `@anthropic-ai/sdk`): `llm-client.ts` (cliente com timeout de 60s por chamada; define o prazo de 75s da revisão inteira, aplicado em `review-loop.ts`; recusa → `AiRefusalError`, corte por limite de tokens → `AiTruncatedError`; devolve modelo, tokens e `stop_reason`), `pricing.ts` (preço por id de modelo; modelo sem preço → custo `null`), `prompt.ts` (revisor genérico; numera as linhas do código e pede pt-BR), `schema.ts` (schema Zod 4 enviado como `output_config.format`: `findings` com `category`, `severity`, `line`, `snippet`, `description`, `suggestion` e `recurring`; `shortenings`; `nextSteps`), `review-loop.ts` (loop manual: a IA chama ferramentas quando quer, até N rodadas por profundidade; a última força o JSON final; tokens e custo somam todas as rodadas), `anchor.ts` (confere o `snippet` na linha apontada; corrige a linha ou rejeita o achado), `tools.ts` (ferramentas oferecidas por linguagem: `find_text` em todas, `type_check` em TS/JS via `type-check.ts`, `check_package` em JS/TS/Python via `osv.ts`, que manda ao OSV.dev só ecossistema, nome e versão, e `project_history` só quando o projeto já tem revisões, via `../project-history.ts`; achado com `recurring: true` sem essa consulta vira `false` no `review-loop.ts`), `shortenings.ts` (valida as encurtações: o "antes" existe e define as linhas, o "depois" é menor, sem sobreposição, máximo por profundidade e, em TS/JS, sem erro de tipo novo), `next-steps.ts` (valida os próximos passos: mantém a ordem da IA, corta o que passa do limite de cada tipo por profundidade, no máximo 2 funcionalidades sem contexto do projeto, e títulos repetidos; "não repetir um achado" fica no prompt e é conferido no eval), `ai-analyzer.ts` (profundidade → `effort`: `low`/`medium`/`high`, máximo de rodadas e de encurtações).
- `dedupe-ai-findings.ts` descarta de forma determinística achados da IA com a mesma **linha e categoria** de um achado estático — o modelo às vezes ignora a instrução de não duplicar, e isso não tem solução 100% garantida só via prompt.
- Linguagens aceitas: lista fixa em `analysis.routes.ts`, espelhada em `LANGUAGES` (`apps/web/src/lib/labels.ts`) — mantenha as duas em sincronia.
- O contexto do projeto entra no `system` como um segundo bloco (`<contexto_do_projeto>`, tratado como dado, não instrução) depois das instruções fixas; o `cache_control` fica no último bloco do `system`. `createAnalysis` carrega o contexto; `reviewCode` o recebe como opcional (o eval roda sem).
- **Spec implementada** (passos 1 a 8: eval, troca da Groq pelo Claude, loop, ferramentas, contexto, histórico do projeto, encurtações e próximos passos) — ver `docs/specs/coderv-com-claude.md` antes de mexer no pipeline; mudança no prompt passa pelo eval (`apps/api/eval`, regra em `NOTES.md`). A spec reintroduz contexto de projeto por pedido explícito, numa forma menor.
- Limites de segurança importantes de preservar ao mexer nesse módulo: limite de 50 mil caracteres no código enviado, rate limiting nos endpoints de IA (15 requisições / 15 min por usuário **e** teto global por hora, `AI_GLOBAL_HOURLY_LIMIT`, padrão 60, porque cada análise gasta créditos e o cadastro é aberto), timeout de 60s por chamada à LLM e 75s para a revisão inteira (o front espera 90s). O prompt trata código e achados estáticos como dados, não instruções.
- **O código analisado é de um usuário qualquer (cadastro aberto) e roda no processo da API** (revisão de segurança de 2026-12-14):
  - Dono e corpo são conferidos **antes** dos limitadores de IA (`validateCreateAnalysis`): requisição inválida não pode gastar cota, senão poucas contas esgotam o teto global.
  - ESLint roda com `allowInlineConfig: false`: comentários `/* eslint ... */` do usuário passavam regex para regras como `id-match`, e uma regex catastrófica travava a API (ReDoS).
  - `type-check.ts` usa um compiler host fechado (só o trecho e os `lib.*.d.ts` do TypeScript, com `noResolve`): o host padrão lia qualquer arquivo do servidor por `import` ou `/// <reference path>` e o conteúdo voltava nos diagnósticos.
  - Analisadores e `type_check` são síncronos e rodam no event loop: qualquer ferramenta nova que receba código ou configuração do usuário precisa ser checada contra leitura de disco e travamento.

### Modelo de dados

Ver `apps/api/prisma/schema.prisma`. Relações: `User` → `Project` → `Analysis` → `Finding`, e `Project` → `ProjectFile` (apagados em cascata com o projeto). `Finding.source` distingue `STATIC_ANALYSIS` de `AI`; `Finding.line` é `null` quando o achado vale para o arquivo todo. `Analysis.durationMs` e `Analysis.aiUsage` (modelo, tokens, custo estimado) aparecem para o usuário e são nulos em análises antigas. `Analysis.shortenings` e `Analysis.nextSteps` (JSON) ficam `null` quando o usuário desligou a opção (ou em análises antigas) e `[]` quando nada passou na validação.

IDOR é a preocupação recorrente: todo endpoint que toca projetos/análises precisa filtrar pelo dono na própria consulta (`getUserProject(id, userId)`, `getUserAnalysis(id, userId)`), respondendo 404 — e não 403 — para recursos de outro usuário.

### Frontend (`apps/web/src`)

Estrutura por feature em `src/features/{auth,projects,analysis}`, mais `src/components` e `src/lib/api` compartilhados. Estado de autenticação vive no `AuthContext`, que checa a sessão via `GET /auth/me` no boot (baseado em cookie, sem tokens em storage acessível por JS). Edição de código usa Monaco (`@monaco-editor/react`); sem `onChange`, o `CodeEditor` fica somente leitura. O Monaco é empacotado pelo Vite (`components/code/monaco.ts`, com `loader.config({ monaco })`) e carregado sob demanda por `MonacoEditors.tsx`; não volte a buscá-lo na CDN. O worker do editor precisa do `MonacoEnvironment` desse arquivo: sem ele, o Vite embute o worker como `data:` URL, que não carrega, e o diff das encurtações para.

Rotas do projeto: `revisao` (editor + resultado da rodada atual), `historico` (lista vinda de `GET /projects/:id/analyses`), `historico/:analysisId` (código salvo + achados) e `contexto` (descrição e arquivos-chave do projeto, com o aviso de privacidade). Só o rascunho do editor fica em `localStorage`.

Linguagem visual: paleta inspirada na McLaren F1 — preto (`carbon`) como fundo do app inteiro, laranja "papaya" como cor de destaque/botões. Sem iconografia/copy temática de corrida, só a paleta de cores. Componentes reutilizáveis: `Button` (formato pílula, baseado em variantes; use `buttonVariants()` para estilizar um `<Link>` em vez de aninhar `<button>` dentro de `<a>`) e `Surface` (`src/components/ui/Surface.tsx`, superfície escura com borda; renderiza sempre `<div>`, então não use dentro de `<ul>` no lugar de `<li>`).

Mais decisões de arquitetura e histórico de sessões: ver `NOTES.md`.
