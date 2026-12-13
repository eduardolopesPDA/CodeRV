# Code Reviewer — Notas do projeto

Resumo do que foi construído e decidido, para retomar o trabalho mesmo sem o histórico da conversa. Data da última sessão: 2026-11-23.

## O que é o projeto

Revisor de código **simples**: o usuário cria projetos, cola um trecho de código (ou abre um arquivo), escolhe linguagem, profundidade e categorias e recebe achados com severidade, categoria, linha, descrição e sugestão. Combina **análise estática** (ESLint/Ruff) com **análise por IA**, e cada revisão fica salva no histórico do projeto.

Até 2026-11-23 o projeto era um revisor guiado por **regras de negócio** cadastradas, com times, contexto permanente e esclarecimentos bloqueantes. Isso foi removido de propósito — ver "Simplificação (2026-11-23)" abaixo.

## Stack

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Monaco Editor + TanStack Query (`apps/web`)
- **Backend**: Node.js + TypeScript + Express (`apps/api`)
- **Banco**: PostgreSQL + Prisma (rodando via Docker Compose)
- **IA**: Groq (`openai/gpt-oss-120b`, camada gratuita), via `groq-sdk`
- **Monorepo**: npm workspaces (`apps/web`, `apps/api`)

## Como rodar

```bash
# na raiz do projeto (C:\Users\Henri\Desktop\CodeRV)
npm install
docker compose up -d          # sobe o Postgres (precisa do Docker Desktop aberto)

# apps/api/.env precisa ter:
#   DATABASE_URL, JWT_SECRET, WEB_ORIGIN, LLM_API_KEY (chave do Groq)

cd apps/api && npx prisma migrate dev   # só na primeira vez / após mudar o schema
npm run dev:api    # roda a API na porta 3333 (a partir da raiz)
npm run dev:web    # roda o front na porta 5173 (a partir da raiz)
```

**Cuidados conhecidos**:
- Reiniciar os servidores várias vezes seguidas às vezes deixa processos `node` "zumbis" presos em portas antigas (erro `EADDRINUSE` silencioso). Se a API ou o front parecerem estar rodando código antigo, mate os processos `node.exe` órfãos e suba de novo.
- No Windows, `prisma generate` falha com `EPERM ... query_engine-windows.dll.node` se houver uma API rodando (ela segura o arquivo do engine). Pare a API antes de gerar o client.
- `prisma migrate dev` não roda em terminal não interativo; para criar uma migração nesse caso, gere o SQL com `prisma migrate diff --from-schema-datamodel <schema antigo> --to-schema-datamodel prisma/schema.prisma --script`, salve em `prisma/migrations/<timestamp>_<nome>/migration.sql` e aplique com `prisma migrate deploy`.

## Modelo de dados

`User` → `Project` (dono direto via `userId`) → `Analysis` → `Finding`.

- `Analysis` guarda `code`, `language`, `depth` (`RAPIDA`/`PADRAO`/`DETALHADA`) e `categories`.
- `Finding` tem `category`, `severity` (`BAIXA`/`MEDIA`/`ALTA`), `line` (`Int?` — `null` = arquivo todo), `description`, `suggestion?`, `source` (`STATIC_ANALYSIS`/`AI`) e `metadata` (o `ruleId` do linter, para achados estáticos).

## Módulos do backend (`apps/api/src/modules`)

- `auth`: registro/login/logout/me, senha com bcrypt, JWT em **cookie httpOnly** (não em localStorage — migrado por segurança, não reverter).
- `projects`: CRUD de projetos do usuário (só `name` e `description`). Acesso por `getUserProject(id, userId)`, que responde 404 tanto para projeto inexistente quanto de outro usuário.
- `analysis`: o núcleo.
  - `analyzers/`: interface `Analyzer` com `EslintAnalyzer` (só `javascript`, via API do ESLint) e `RuffAnalyzer` (`python`, via subprocess — degrada graciosamente se o binário `ruff` não estiver instalado). Ambos devolvem `line` numérico.
  - `ai/`: `prompt.ts` (revisor genérico; numera as linhas do código para a IA acertar `line` e pede respostas em pt-BR), `schema.ts` (JSON Schema estrito do Groq + validação Zod; `line` inválida vira `null` em vez de derrubar a análise), `llm-client.ts`, `ai-analyzer.ts`.
  - `dedupe-ai-findings.ts`: descarta achado da IA com mesma **linha e categoria** de um achado estático.
  - Endpoints: `POST /projects/:id/analyses`, `GET /projects/:id/analyses` (resumo para o histórico, com contagem por severidade e sem o código) e `GET /analyses/:id`.
  - Linguagens aceitas: lista fixa em `analysis.routes.ts` (JavaScript, TypeScript, Python, Java, Go, Rust, PHP, C#), espelhada em `LANGUAGES` no front.

## Segurança

Revisão anterior corrigiu IDOR, falta de error handler global (`express-async-errors` + middleware), race conditions (captura de `P2002` do Prisma), JWT sem allow-list de algoritmo e migrou o JWT para cookie `httpOnly`.

Limites que precisam ser mantidos ao mexer na análise: 50k caracteres por código enviado, rate limiting nos endpoints de IA (15 / 15 min por usuário), timeout de 60s na chamada à LLM.

Qualquer endpoint novo que toque projetos/análises precisa filtrar pelo dono (`project.userId`) — hoje isso é feito em uma única consulta (`{ id, userId }` / `{ id, project: { userId } }`).

## IA (Groq)

- Modelo: `openai/gpt-oss-120b` (gratuito, suporta JSON Schema estrito — a resposta é validada estruturalmente pelo próprio provedor, não só por instrução de prompt).
- O modelo às vezes ignora a instrução de não duplicar achados estáticos — por isso o filtro determinístico em `dedupe-ai-findings.ts`.
- Sem a instrução explícita de idioma no prompt, ele respondia em inglês.
- Chave (`LLM_API_KEY`) fica em `apps/api/.env` — **nunca cole chaves de API direto no chat**, edite o `.env` direto.

## Frontend

- Autenticação via cookie httpOnly (contexto `AuthContext`, checa sessão com `GET /auth/me` no boot; a resposta vem como `{ user }`).
- Projeto tem duas abas: **Revisão** (editor + configuração + resultado da rodada atual) e **Histórico** (lista vinda da API; cada item abre o código salvo em modo somente leitura + achados).
- Só o rascunho do editor fica em `localStorage`.
- Design: inspirado na paleta da McLaren F1 — preto (`carbon`) como fundo do app inteiro, laranja "papaya" como cor de destaque/botões. Sem elementos temáticos de corrida (só a paleta de cores).
- Componentes reutilizáveis: `Button` (pílula, variantes; `buttonVariants()` para estilizar links sem aninhar `<button>` em `<a>`) e `Surface`/`Panel` (superfícies escuras com borda, sempre `<div>`).

## Simplificação (2026-11-23)

Removido de propósito, para o CodeRV virar um revisor simples:
- **Times** (`Team`, `TeamMember`): projetos passaram a pertencer direto ao usuário. A migração atribuiu cada projeto existente ao OWNER do time antigo.
- **Regras de negócio** (`Rule`, `RuleVersion`, `AnalysisRuleVersion`) e escopo por glob (dependência `minimatch`).
- **Contexto do projeto** (objetivo, tecnologias, linguagens suportadas, arquitetura, convenções) e **contexto permanente** (`ContextEntry`).
- **Esclarecimento/disputa e bloqueio** (`Clarification`, `Finding.isBlocking`).
- Campos de achado `classification`, `confidence`, `evidence` e `location` (trocado por `line`, com backfill a partir do texto antigo).
- Pacote `packages/shared`, que não era importado por ninguém.

## Possíveis próximos passos

- **Em andamento**: migrar para o Claude Haiku 5.5 e adicionar contexto do projeto (descrição + arquivos-chave + histórico), sugestões de encurtação (antes/depois) e próximos passos, com tools que a IA decide chamar. Spec em `docs/specs/coderv-com-claude.md` (substitui `docs/specs/ia-tools-e-loops.md`).
- Excluir revisões do histórico e paginar a lista (hoje devolve todas).
- ESLint para TypeScript (hoje TS só passa pela IA).
- Mostrar os nomes das categorias com acento na mensagem "Nada encontrado em ..." (hoje mostra a chave crua, ex. `seguranca`).
