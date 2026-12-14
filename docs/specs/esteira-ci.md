# Esteira de CI do CodeRV

> Status: **implementada** (2026-12-13, branch `ci/esteira`). Pausa as etapas da `coderv-com-claude.md` (passo 8 em diante) até a esteira estar de pé.
>
> Diferenças em relação ao plano: o Vitest ficou na versão 3 (a 5 traz o Vite 8, que quebra o `@vitejs/plugin-react` do front); o npm 11 exigiu aprovar os scripts de instalação (`allowScripts`); e a auditoria acusava 2 críticas e 5 altas, resolvidas no mesmo branch com `bcrypt` 6, override do `dompurify` 3.5, Zod 4 e React Router 7.

## 1. Por quê

Hoje nada roda sozinho: a validação é o `build` dos dois apps na máquina de quem mexeu, os commits vão direto na `main` e não existe teste, lint nem formatação. Já escaparam coisas que uma esteira pegaria (um `.pyc` commitado, migração quase esquecida, a chave da API no lugar errado do `.env`).

## 2. Decisões

| Tema | Decisão |
|---|---|
| CD | **Só CI por enquanto.** Sem hospedagem; deploy e imagens Docker ficam para quando houver onde publicar. |
| Eval | **Só manual**: um workflow com botão (`workflow_dispatch`) que usa a chave guardada como segredo do repositório. Nunca roda sozinho. |
| Fluxo | **Branch + PR**: cada mudança num branch, com PR; o CI precisa passar antes do merge. A proteção da `main` é configurada no GitHub pelo dono do repositório. |
| Extras | Lint (ESLint + Prettier), auditoria de dependências, varredura de segredos e os primeiros testes automatizados. |
| Node | **26** (LTS desde outubro de 2026, a versão usada no desenvolvimento), fixado em `.nvmrc` e lido pelo CI. |

## 3. O que o CI faz (`.github/workflows/ci.yml`)

Dispara em todo PR para a `main` e em todo push na `main`. Cancela a execução anterior do mesmo branch. Permissão só de leitura no repositório.

| Job | Passos | Falha quando |
|---|---|---|
| **segredos** | `gitleaks` no histórico do PR | aparece algo com cara de chave, token ou senha |
| **lint** | `npm ci`, `npm run lint` (ESLint), `npm run format:check` (Prettier) | regra de lint quebrada ou arquivo fora do formato |
| **api** | Postgres 16 como serviço; `npm ci`; `prisma generate`; `prisma migrate deploy` num banco vazio; checagem de deriva entre o `schema.prisma` e as migrações; `npm run build`; testes (unitários e de integração); autoteste do avaliador do eval | build quebrado, migração que não aplica, schema sem migração, teste falhando |
| **web** | `npm ci`, `npm run typecheck`, testes, `npm run build` | erro de tipo, teste falhando, build quebrado |
| **auditoria** | `npm audit --omit=dev --audit-level=high` | vulnerabilidade alta ou crítica numa dependência de produção |

- **Deriva do schema**: `prisma migrate diff --from-migrations ... --to-schema-datamodel ... --exit-code` com um banco de sombra no mesmo Postgres de serviço. Pega o caso "mudei o `schema.prisma` e esqueci a migração".
- **Ruff**: o job `api` instala o `ruff` (pip) para os testes do analisador de Python rodarem como em produção.
- Nenhum job do CI chama a API da Anthropic. Os testes que passam pela IA usam um cliente falso.

## 4. Lint e formatação

- **Prettier** na raiz, com `printWidth` 120 na API (o código já segue isso) e 80 no front (que já está formatado assim). A primeira formatação vai num **commit só de formatação**, registrado em `.git-blame-ignore-revs` para não poluir o `git blame`.
- **ESLint** (configuração plana, na raiz): `typescript-eslint` recomendado nos dois apps e `eslint-plugin-react-hooks` no front. Começa só com regras que pegam bug (não estilo; estilo é do Prettier). Correções de lint vão em commits separados da configuração.
- **Não interfere no analisador**: o `eslint.analyzer.ts` usa a classe `Linter` com regras inline e não lê arquivos de configuração, então a configuração do repositório não muda a análise do código dos usuários.
- Scripts novos na raiz: `npm run lint`, `npm run format`, `npm run format:check`, `npm test`.

## 5. Testes

**Vitest** nos dois workspaces (já combina com o Vite do front e roda TypeScript sem build).

Primeira leva, na API (onde está o risco):

| O quê | Tipo | Por quê |
|---|---|---|
| `ai/anchor.ts` | unitário | linha corrigida, achado rejeitado, `line` nulo |
| `ai/shortenings.ts` | unitário | os 6 casos já testados à mão (inexistente, maior, sobreposição, erro de tipo, máximo, válido) |
| `ai/type-check.ts` | unitário | erro real aparece; import e `any` implícito não |
| `ai/tools.ts` | unitário | quais ferramentas aparecem por linguagem e histórico; erro vira `is_error` |
| `ai/review-loop.ts` | unitário, cliente falso | ferramentas em paralelo, rodada de correção, última rodada sem ferramentas, `recurring` forçado a `false`, recusa e corte viram os erros certos |
| `analyzers/*` | unitário | ESLint e Ruff devolvem linha numérica; Ruff ausente degrada sem quebrar |
| Rotas de projetos, arquivos-chave e análises | integração (Postgres de serviço) | **IDOR**: outro usuário recebe 404 em tudo; limites de contexto e arquivos; `shortenings: false` grava `null` |

No front, só o que é lógica pura (`lib/format.ts`, `lib/api/errors.ts`). Testes de tela ficam para depois.

## 6. Eval manual (`.github/workflows/eval.yml`)

- Botão no GitHub Actions com entradas `variant` (ex.: `v8`) e `reps` (padrão 3).
- Usa o segredo `ANTHROPIC_API_KEY` do repositório (criado pelo dono, nunca no código).
- Instala o `ruff`, para os casos Python terem análise estática como na máquina local.
- **Nunca passa `--approve-harness`**: se o harness mudou sem aprovação registrada, o eval recusa rodar, como hoje.
- Resultado (`results.jsonl` e transcrições) sai como artefato do workflow; quem quiser registrar a variante baixa e commita, como hoje.

## 7. Dependabot (`.github/dependabot.yml`)

- npm (semanal, atualizações menores e de correção agrupadas) e GitHub Actions (semanal).
- Grupos que sobem juntos: `prisma` (`prisma` e `@prisma/*`) e `react` (`react`, `react-dom` e os tipos).
- **Nenhuma versão principal de pacote npm** (decidido em 2026-12-14): sozinho, o Dependabot subia um pacote sem os parceiros e não adaptava o código, e os PRs #7, #8, #10 e #11 precisaram de correção à mão. Versões principais viram tarefa planejada, uma por vez, num branch próprio; vale revisar as pendentes de tempos em tempos (por exemplo, uma vez por mês). O job `auditoria` avisa se uma vulnerabilidade só tiver correção numa versão principal. Ao planejar, lembrar:
  - `typescript`: o TypeScript 7 removeu a Compiler API que o `type_check` usa;
  - `eslint`: o ESLint 10 removeu o modo `eslintrc` que o analisador usa;
  - `zod`: os helpers do SDK aceitam só o Zod 3 e o 4.
- As GitHub Actions continuam recebendo versão principal.

## 8. O que fica com o dono do repositório

O `gh` não está instalado nesta máquina, então estes passos são feitos na interface do GitHub:

1. **Proteção da `main`** (Settings → Branches): exigir PR, exigir os checks `segredos`, `lint`, `api`, `web` e `auditoria`, bloquear force push.
2. **Segredo `ANTHROPIC_API_KEY`** (Settings → Secrets and variables → Actions), só se for usar o eval manual. Vale uma chave separada da de desenvolvimento, com limite de gasto no Console da Anthropic.
3. **Abrir e aprovar os PRs** desta esteira.

## 9. Plano (commits pequenos, num branch `ci/esteira`)

1. Este plano.
2. `.nvmrc` com Node 26 e `engines` no `package.json`.
3. Prettier: configuração e scripts.
4. Prettier: formatação do repositório (commit só de formatação) e `.git-blame-ignore-revs`.
5. ESLint: configuração e script.
6. ESLint: correções que ele apontar (em commits separados se forem muitas).
7. Vitest nos dois workspaces e o `npm test` na raiz.
8. Testes unitários da API.
9. Testes de integração das rotas (IDOR e limites).
10. Testes do front (lógica pura).
11. `ci.yml`.
12. `eval.yml`.
13. `dependabot.yml`.
14. Documentação: CLAUDE.md (comandos, fluxo com PR), NOTES.md e README.

O primeiro PR abre já no passo 11, para ver o CI rodando de verdade antes dos passos finais.

## 10. Fora de escopo

- Deploy, hospedagem e imagens Docker.
- Testes de tela (componentes e ponta a ponta no navegador).
- Rodar o eval automaticamente.
- Cobertura mínima de testes como regra (primeiro existir teste; meta de cobertura depois).
