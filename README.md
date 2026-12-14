# CodeRV

O CodeRV é um revisor de código simples: você cria um projeto, cola o código (ou abre um arquivo), escolhe a profundidade e as categorias e recebe uma lista de achados com severidade, linha e sugestão de correção. Ele combina **análise estática** (ESLint/Ruff) com **análise por IA**, e cada revisão fica salva no histórico do projeto.

## Stack

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Monaco Editor + TanStack Query (`apps/web`)
- **Backend**: Node.js + TypeScript + Express (`apps/api`)
- **Banco de dados**: PostgreSQL + Prisma (via Docker Compose)
- **IA**: Claude Haiku 5.5 (`claude-haiku-5-5`), via `@anthropic-ai/sdk`
- **Monorepo**: npm workspaces (`apps/web`, `apps/api`)

## Como funciona

- Cada usuário tem os próprios **projetos**, que servem para agrupar revisões.
- Uma revisão roda um **analisador estático plugável** (ESLint para JavaScript, Ruff para Python — degrada graciosamente se o binário não estiver instalado) e a **revisão da IA**. Um achado da IA na mesma linha e categoria de um achado do linter é descartado como duplicata.
- Cada achado tem **severidade** (alta/média/baixa), **categoria** (bugs, segurança, performance, legibilidade, boas práticas), **linha**, **descrição** e, quando houver, **sugestão**.
- Além dos achados, a IA pode sugerir **encurtações** (trecho antes e depois, conferidas pelo servidor) e **próximos passos** (melhorias para o código e funcionalidades para construir em seguida, em ordem de prioridade). As duas opções ficam ligadas por padrão e podem ser desligadas no painel.
- A aba **Contexto** guarda uma descrição do projeto e até 5 arquivos-chave (README, package.json etc.), enviados à IA junto com cada análise. A IA também consulta o histórico do projeto e marca como **recorrente** um problema que já apareceu antes.
- O **histórico** de cada projeto lista as revisões anteriores; cada uma pode ser reaberta com o código, os achados e as sugestões salvas.

## Como rodar

```bash
npm install
docker compose up -d          # sobe o Postgres (precisa do Docker Desktop aberto)

# apps/api/.env precisa ter:
#   DATABASE_URL, JWT_SECRET, WEB_ORIGIN, ANTHROPIC_API_KEY (chave da API da Anthropic)

cd apps/api && npx prisma migrate dev   # só na primeira vez / após mudar o schema
npm run dev:api    # API na porta 3333
npm run dev:web    # front na porta 5173
```

O frontend lê `VITE_API_URL` (opcional); sem ela, assume `http://localhost:3333`.

Validação (o mesmo que o CI roda em cada PR):

```bash
npm run lint           # ESLint
npm run format:check   # Prettier (npm run format corrige)
npm test               # Vitest nos dois apps
```

Os testes de integração da API precisam de um banco só deles (`TEST_DATABASE_URL`, ver `apps/api/.env.example`); sem ele, são pulados. Para a análise estática de Python, instale o [Ruff](https://docs.astral.sh/ruff/) (`pipx install ruff`).

Comandos do `apps/web`:

```bash
npm run dev        # vite
npm run typecheck  # tsc --noEmit
npm run build      # tsc -b && vite build
```

## Frontend (`apps/web`)

Design system próprio (dark studio + acento papaya), tokens no `tailwind.config.js`, primitivos em `src/components/ui` e feature modules em `src/features`.

- **Rotas**: `/login`, `/register`, `/projects`, `/projects/:id/revisao`, `/projects/:id/historico`, `/projects/:id/historico/:analysisId` e `/projects/:id/contexto`. As abas do projeto são rotas — a URL é compartilhável e o botão voltar funciona.
- **Estado de servidor**: TanStack Query, com keys em `src/lib/query/keys.ts`.
- **API**: `src/lib/api/*`, com `ApiError` que absorve tanto `{ error: "CODE" }` quanto o `flatten()` do Zod.
- **Análise**: só o rascunho do editor fica em `localStorage` por projeto (trocar de aba não perde o código); o histórico vem da API.
- **Monaco**: tema escuro custom (`coderv`) em `src/components/code/CodeEditor.tsx`; sem `onChange`, o editor fica somente leitura. Empacotado pelo Vite e carregado sob demanda (`src/components/code/monaco.ts`), sem CDN.

Ver `NOTES.md` para decisões de arquitetura e o restante do contexto do projeto.
