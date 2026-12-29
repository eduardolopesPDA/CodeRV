# Code Reviewer — Notas do projeto

Resumo do que foi construído e decidido, para retomar o trabalho mesmo sem o histórico da conversa. Data da última sessão: 2026-12-14.

## O que é o projeto

Revisor de código **simples**: o usuário cria projetos, cola um trecho de código (ou abre um arquivo), escolhe linguagem, profundidade e categorias e recebe achados com severidade, categoria, linha, descrição e sugestão. Combina **análise estática** (ESLint/Ruff) com **análise por IA**, e cada revisão fica salva no histórico do projeto.

Até 2026-11-23 o projeto era um revisor guiado por **regras de negócio** cadastradas, com times, contexto permanente e esclarecimentos bloqueantes. Isso foi removido de propósito — ver "Simplificação (2026-11-23)" abaixo.

## Stack

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Monaco Editor + TanStack Query (`apps/web`)
- **Backend**: Node.js + TypeScript + Express (`apps/api`)
- **Banco**: PostgreSQL + Prisma (rodando via Docker Compose)
- **IA**: Claude Haiku 5.5 (`claude-haiku-5-5`), via `@anthropic-ai/sdk` (até 2026-12-13 era a Groq, `openai/gpt-oss-120b`)
- **Monorepo**: npm workspaces (`apps/web`, `apps/api`)

## Como rodar

```bash
# na raiz do projeto (C:\Users\Henri\Desktop\CodeRV)
npm install
docker compose up -d          # sobe o Postgres (precisa do Docker Desktop aberto)

# apps/api/.env precisa ter:
#   DATABASE_URL, JWT_SECRET, WEB_ORIGIN, ANTHROPIC_API_KEY (chave da API da Anthropic)

cd apps/api && npx prisma migrate dev   # só na primeira vez / após mudar o schema
npm run dev:api    # roda a API na porta 3333 (a partir da raiz)
npm run dev:web    # roda o front na porta 5173 (a partir da raiz)
```

**Cuidados conhecidos**:
- Reiniciar os servidores várias vezes seguidas às vezes deixa processos `node` "zumbis" presos em portas antigas (erro `EADDRINUSE` silencioso). Se a API ou o front parecerem estar rodando código antigo, mate os processos `node.exe` órfãos e suba de novo.
- No Windows, `prisma generate` falha com `EPERM ... query_engine-windows.dll.node` se houver uma API rodando (ela segura o arquivo do engine). Pare a API antes de gerar o client.
- `prisma migrate dev` não roda em terminal não interativo; para criar uma migração nesse caso, gere o SQL com `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` (Prisma 7), salve em `prisma/migrations/<timestamp>_<nome>/migration.sql` e aplique com `prisma migrate deploy`.

## Modelo de dados

`User` → `Project` (dono direto via `userId`) → `Analysis` → `Finding`, e `Project` → `ProjectFile`.

- `Project` tem `name` (até 100 caracteres), `description` (até 500) e `context` (até 4.000, enviado à IA). `ProjectFile` são os arquivos-chave (`path` único por projeto; até 5, 15.000 caracteres cada, 40.000 no total).
- `Analysis` guarda `code`, `language`, `depth` (`RAPIDA`/`PADRAO`/`DETALHADA`), `categories`, `durationMs` (tempo total, linter + IA) e `aiUsage` (modelo, tokens de entrada/saída/cache e custo estimado, calculado e gravado na hora da análise). Os dois últimos são nulos em análises feitas antes de 2026-12-13. `shortenings` e `nextSteps` (JSON) ficam `null` quando o usuário desligou a opção ou em análises antigas, e `[]` quando nada passou na validação.
- `Finding` tem `category`, `severity` (`BAIXA`/`MEDIA`/`ALTA`), `line` (`Int?` — `null` = arquivo todo), `description`, `suggestion?`, `source` (`STATIC_ANALYSIS`/`AI`) e `metadata` (o `ruleId` do linter, para achados estáticos).

## Módulos do backend (`apps/api/src/modules`)

- `auth`: registro/login/logout/me, senha com bcrypt, JWT em **cookie httpOnly** (não em localStorage — migrado por segurança, não reverter).
- `projects`: projetos do usuário, com contexto e arquivos-chave. O middleware `requireOwnedProject` (`project-access.ts`) busca o projeto com `getUserProject(id, userId)` e responde 404 tanto para projeto inexistente quanto de outro usuário. Gravar arquivo-chave trava a linha do projeto (`SELECT ... FOR UPDATE`) para os limites valerem com gravações simultâneas.
- `analysis`: o núcleo.
  - `analyzers/`: interface `Analyzer` com `EslintAnalyzer` (só `javascript`, via API do ESLint) e `RuffAnalyzer` (`python`, via subprocess — degrada graciosamente se o binário `ruff` não estiver instalado). Ambos devolvem `line` numérico.
  - `ai/`: integração com o Claude: prompt, schema, loop com ferramentas, ancoragem, encurtações e próximos passos. A lista de arquivos e o papel de cada um estão no `CLAUDE.md`.
  - `dedupe-ai-findings.ts`: descarta achado da IA com mesma **linha e categoria** de um achado estático.
  - Endpoints: `POST /projects/:id/analyses`, `GET /projects/:id/analyses` (resumo para o histórico, com contagem por severidade e sem o código) e `GET /analyses/:id`.
  - Linguagens aceitas: lista fixa em `analysis.routes.ts` (JavaScript, TypeScript, Python, Java, Go, Rust, PHP, C#), espelhada em `LANGUAGES` no front.

## Segurança

Revisão anterior corrigiu IDOR, falta de error handler global (hoje o Express 5 repassa sozinho ao `error-handler.ts` os erros de handlers `async`), race conditions (captura de `P2002` do Prisma), JWT sem allow-list de algoritmo e migrou o JWT para cookie `httpOnly`.

Limites que precisam ser mantidos ao mexer na análise: 50k caracteres por código enviado, rate limiting nos endpoints de IA (15 / 15 min por usuário e teto global por hora, `AI_GLOBAL_HOURLY_LIMIT`, padrão 60), timeout de 60s na chamada à LLM. O teto global existe porque cada análise gasta créditos da Anthropic e qualquer pessoa pode criar contas.

Qualquer endpoint novo que toque projetos/análises precisa filtrar pelo dono (`project.userId`) — hoje isso é feito em uma única consulta (`{ id, userId }` / `{ id, project: { userId } }`).

## IA (Claude)

- Modelo: `claude-haiku-5-5` (US$ 0,10 / US$ 0,50 por milhão de tokens de entrada/saída com prompt até 100K tokens; acima disso a faixa é 5× mais cara). A resposta segue um JSON Schema garantido pela API (`output_config.format`) e é validada de novo com Zod.
- Profundidade → `effort`: RÁPIDA `low`, PADRÃO `medium`, DETALHADA `high`. O pensamento adaptativo fica no padrão (ligado).
- Erros: 429 → `AI_PROVIDER_RATE_LIMITED`; timeout ou prazo de 75s → `AI_TIMEOUT`; credencial ausente ou inválida → `AI_NOT_CONFIGURED`; `stop_reason: "refusal"` → `AI_REFUSED`; resposta cortada no limite de tokens → `AI_TRUNCATED`; 5xx/529 da Anthropic depois dos retries → `AI_PROVIDER_UNAVAILABLE`; teto global → `AI_GLOBAL_LIMIT`.
- Mesmo com JSON garantido, o filtro de duplicatas contra o linter (`dedupe-ai-findings.ts`) continua: ele é a garantia determinística de não repetir achados.
- Chave (`ANTHROPIC_API_KEY`) fica em `apps/api/.env`. **Nunca cole chaves de API direto no chat**, edite o `.env` direto. A API é pré-paga: sem créditos, as chamadas falham.
- Spec `docs/specs/coderv-com-claude.md` implementada (passos 1 a 8: eval, troca da Groq, loop, ferramentas, contexto, histórico, encurtações e próximos passos); o spike de 2026-12-13 está no §15.

## Frontend

- Autenticação via cookie httpOnly (contexto `AuthContext`, checa sessão com `GET /auth/me` no boot; a resposta vem como `{ user }`).
- Projeto tem três abas: **Revisão** (editor + configuração + resultado da rodada atual), **Histórico** (lista vinda da API; cada item abre o código salvo em modo somente leitura + achados) e **Contexto** (descrição e arquivos-chave enviados à IA, com o aviso de privacidade).
- O Monaco é empacotado pelo Vite e carregado sob demanda (`components/code/monaco.ts` e `MonacoEditors.tsx`); até 2026-12-14 vinha da CDN jsDelivr.
- Só o rascunho do editor fica em `localStorage`.
- Design: inspirado na paleta da McLaren F1 — preto (`carbon`) como fundo do app inteiro, laranja "papaya" como cor de destaque/botões. Sem elementos temáticos de corrida (só a paleta de cores).
- Componentes reutilizáveis: `Button` (pílula, variantes; `buttonVariants()` para estilizar links sem aninhar `<button>` em `<a>`) e `Surface` (superfície escura com borda, sempre `<div>`).

## Simplificação (2026-11-23)

Removido de propósito, para o CodeRV virar um revisor simples:
- **Times** (`Team`, `TeamMember`): projetos passaram a pertencer direto ao usuário. A migração atribuiu cada projeto existente ao OWNER do time antigo.
- **Regras de negócio** (`Rule`, `RuleVersion`, `AnalysisRuleVersion`) e escopo por glob (dependência `minimatch`).
- **Contexto do projeto** (objetivo, tecnologias, linguagens suportadas, arquitetura, convenções) e **contexto permanente** (`ContextEntry`).
- **Esclarecimento/disputa e bloqueio** (`Clarification`, `Finding.isBlocking`).
- Campos de achado `classification`, `confidence`, `evidence` e `location` (trocado por `line`, com backfill a partir do texto antigo).
- Pacote `packages/shared`, que não era importado por ninguém.

## Revisão geral (2026-12-14)

Quatro frentes (segurança, bugs, qualidade, telas e acessibilidade), cada uma com um revisor só de leitura; os achados graves foram reproduzidos antes de corrigir. Os achados ficam no histórico da conversa; os lotes:

- **Lote 1, segurança (branch `fix/seguranca`)**: ReDoS pelo ESLint com config inline (27 letras = 24 s; 30 letras passaram de 2 min); `type_check` lendo arquivos do servidor (o valor de um arquivo de teste voltou no diagnóstico); teto global de IA esgotável com requisições inválidas; `/auth` sem limite de tentativas e com diferença de tempo entre e-mail existente e inexistente; Postgres do Docker publicado em todas as interfaces; erros 4xx do Express virando 500 e limite de 100 KB do `express.json` recusando análise válida. Os testes novos de cada item falham com o código antigo.
- **Ficou para depois** (decisão do dono): rodar analisadores e `type_check` num `worker_thread` com timeout (tipos patológicos ainda podem demorar no event loop); o teto global (60/h) é igual ao máximo de um só usuário (15 a cada 15 min), então um usuário legítimo sozinho ainda pode esgotá-lo; o 409 `EMAIL_IN_USE` no cadastro continua (só ficou mais lento de explorar).
- **Lote 2, bugs (branch `fix/bugs`)**: validação de encurtações enxergava só os 20 primeiros erros do TypeScript; encurtação de bloco repetido ia sempre para a primeira cópia; achados do linter ignoravam as categorias pedidas (decisão do dono: filtrar; o eval pede as 5, então não muda); análise sem categoria era enviada e voltava com a mensagem em inglês do Zod; "Nada encontrado em" mostrava as chaves (`seguranca`); troca de sessão no mesmo navegador mostrava por um instante o cache do usuário anterior.
- **Lote 3, acessibilidade (branch `fix/acessibilidade`)**: contraste (texto escuro nos botões laranja, decisão do dono a partir de capturas antes/depois; `text-subtle` a 55%; bordas de controles `carbon-400`; números de linha do editor), foco preso em diálogos e na gaveta do celular (`lib/focus.ts`), troca de aba sem remontar a página e foco no título ao trocar de página, setas na profundidade e no menu, retorno durante a análise e resultado que não some ao trocar de aba (`lastAnalysisId` no rascunho), nomes do Monaco e dica do Ctrl+M, erros de campo anunciados, toasts de erro fixos com "Fechar", confirmação antes de remover arquivo-chave e limpar o editor (decisão do dono: diálogo, não "Desfazer"), origem "Linter"/"IA" com um nome só, títulos e landmarks.
- **Lote 4, qualidade e docs (branch `chore/qualidade`)**: testes do filtro de duplicatas e do cálculo de custo; código morto removido do front; uma lista só de categorias, com severidade e profundidade vindas do Prisma; limites num lugar só em cada app; middleware `requireOwnedProject` e `parseBody` (o teste de mutação sem o filtro de dono derrubou os 10 testes de IDOR); rascunho da Revisão tipado. Mais quatro correções: CORS só para as origens de `WEB_ORIGIN` (lista separada por vírgula; antes, qualquer `localhost:porta` passava sempre que o `NODE_ENV` não fosse `production`, e em produção a API agora não sobe sem a variável); gravações simultâneas de arquivos-chave furavam o limite de 5 (reproduzido: 10 de uma vez passavam); nome e descrição do projeto sem teto; Monaco vindo da CDN. Também: timeout maior nos testes da API, porque a primeira checagem de tipos levou de 8 a 15 s com pouca memória livre.
- **Ficou para depois no lote 4** (decisão do dono): paginar e excluir revisões do histórico; o teto global de IA continua igual ao máximo de um usuário; analisadores num `worker_thread`.
- Depois dos lotes, a funcionalidade de gerar spec a partir dos achados (decidida em 2026-12-14: para agente de IA, modelo fixo sem IA, com os itens que o usuário marcar).

## Publicação na Vercel (2026-12-14)

Decisões do dono: publicar de graça na Vercel, sem domínio próprio por enquanto, com acesso só da equipe; as specs a partir dos achados entram depois do lançamento. Branch `chore/deploy-vercel`; passo a passo no README ("Publicar na Vercel").

- **Um projeto só** na Vercel, a partir da raiz: front estático (`apps/web/dist`) e API como uma função em `/api` (`api/index.ts` → `apps/api/src/vercel.ts`, que monta o Express com `app.use("/api", app)`). Mesmo endereço para os dois porque o cookie de sessão é `SameSite=Lax`: com front e API em `*.vercel.app` diferentes (sufixo público), o navegador trataria como sites distintos e não mandaria o cookie no `fetch`. Assim nada muda na segurança do cookie.
- `vercel.json`: `prisma generate` na instalação (a função é empacotada antes do build), migrações só em produção (`scripts/vercel-build.sh`, via `DATABASE_URL_UNPOOLED`, porque o pooler do Neon não serve para migrar), `maxDuration` de 90 s (a revisão tem prazo de 75 s), os `lib.*.d.ts` do TypeScript incluídos à mão (o `type_check` os lê do disco e o rastreador de arquivos não os enxerga), rewrite de `/api/*` e fallback para o `index.html`.
- `apps/api/src/vercel-env.ts` força `NODE_ENV=production` na função: cookie `Secure`, `WEB_ORIGIN` obrigatório e cadastro fechado dependem dele.
- **Cadastro fechado** (`REGISTRATION_ALLOWED_EMAILS`, lista ou `*`): sem a variável, aberto fora de produção (dev e testes como antes) e fechado em produção. A checagem vem antes da busca do e-mail, então quem está fora da lista não descobre quem tem conta.
- Simulado localmente antes do primeiro deploy (front compilado com `VITE_API_URL=/api` e a entrada da Vercel no mesmo servidor): health, fallback do front, cadastro fechado, CORS barrando outra origem, login com cookie `HttpOnly; Secure; SameSite=Lax; Path=/`, `/auth/me`, projetos e histórico. O empacotamento da função pela Vercel em si só dá para conferir no primeiro deploy.
- Limitações aceitas: limitadores de taxa em memória (por instância da função; acesso só da equipe e limite de gasto no console da Anthropic como garantia), sem Ruff (análise estática de Python desligada) e deploys de preview sem login nem migrações.

## Possíveis próximos passos

- **Esteira de CI** (2026-12-13, branch `ci/esteira`, plano em `docs/specs/esteira-ci.md`): `.nvmrc` (Node 26), Prettier, ESLint, Vitest (testes unitários da API, integração das rotas com Postgres real e IDOR, lógica pura do front), `ci.yml` (segredos, lint, api, web, auditoria), eval manual (`eval.yml`) e Dependabot. A auditoria obrigou a atualizar `bcrypt` 6, Zod 4 e React Router 7 e a forçar `dompurify` 3.5. Achados no caminho: o Ruff não estava instalado na máquina de desenvolvimento, então a análise estática de Python nunca rodou localmente (nem no eval); o editor carregava o Monaco de uma CDN em tempo de execução (resolvido no lote 4). Telas conferidas pelo dono com o React Router 7 (2026-12-13). Proteção da `main` (2026-12-14): o GitHub só aplica rulesets em repositório privado nos planos pagos (Pro/Team); o dono decidiu não assinar por ora, então a `main` não tem regra e o combinado é só fazer merge com os 5 checks verdes. Dependabot (2026-12-14, PR #18): não propõe mais versões principais de pacotes npm; elas viram tarefa planejada.
- **Migração para o Claude Haiku 5.5** com contexto do projeto, encurtações, próximos passos e tools escolhidas pela IA: concluída em 2026-12-14 (passo 8, PR #20). Spec: `docs/specs/coderv-com-claude.md` (substitui `docs/specs/ia-tools-e-loops.md`). Histórico:
  - Feito: spike (§15 da spec); passo 2 (troca da Groq pelo Claude); passo 1 (eval em `apps/api/eval`, resultados em `.claude/hillclimb/review/`); passo 3 (loop com `find_text`, ancoragem por `snippet` e rodada de correção); passo 4 (`type_check` em TS/JS e `check_package` via OSV.dev em JS/TS/Python); passo 5 (contexto do projeto: `Project.context`, `ProjectFile`, aba Contexto, bloco `<contexto_do_projeto>` no system com ponto de cache); passo 6 (`project_history` e selo "Recorrente"). Fora do plano, mas pedidos: tempo, tokens e custo visíveis para o usuário; teto global de análises por hora.
  - Eval (20 casos × 3 repetições): base → v1 = iscas ok 83% → 96,5%, recall 99% → 100%, linha exata 93% → 98%. A IA não chamou `find_text` nenhuma vez: o ganho veio do "confirme antes de reportar" e do `snippet` obrigatório. v1 → v2 (passo 4): sem diferença fora do ruído (iscas ok 96,5% → 96,5%, recall 100% → 100%, linha exata 98% → 96,7%, casos limpos 100% → 89%, um único achado a mais em 9 execuções); custo mediano US$ 0,00073 → 0,00088 (+20%, pelas definições das ferramentas no prompt). A IA não chamou nenhuma ferramenta no eval, que roda em PADRÃO e não tem casos que dependam do compilador ou de versões de pacotes; em teste manual no DETALHADO ela usou `type_check` e `check_package` sozinha. v2 → v3 (passo 5, eval sem contexto): iscas ok 96,5% → 93% (−3,5 ±4,7, ruído), resto igual; custo mediano US$ 0,00088 → 0,00060 (−32%) porque o prefixo (tools + system) passou a vir do cache em 55 de 60 análises. Em teste manual com contexto, a IA citou a convenção do projeto (centavos, não float) e o express do package.json. v3 → v4 (passo 6, eval sem histórico): tudo dentro do ruído. Atenção: de v1 para v4 os casos limpos caíram de 100% para 78% (−22 ±22) e a linha exata de 98% para 94%; as falhas são sempre achados MÉDIOS especulativos (calibração de severidade, pendente desde a base), sem ferramenta envolvida.
  - Casos limpos (investigado em 2026-12-13): não pioravam a cada versão. A IA faz sempre as mesmas suspeitas nos 3 casos limpos (validação de `quantidade`, `pagina = Infinity`, argumentos do `debounce`); só a severidade oscila entre BAIXA e MÉDIA. Execuções com achado MÉDIO, de 9: base 2, v1 0, v2 1, v3 1, v4 2. Com 3 casos, o IC 95% de `limpo_ok` era ±48 pontos: a régua não enxergava nada. Foram adicionados 5 casos limpos (25 casos, 8 limpos).
  - **Regra do eval**: rodar `npx tsx eval/compare.ts <anterior> <referência> <variante>` (em `apps/api`). A variante só entra se não houver REGRESSÃO (IC 95% pareado inteiro abaixo de zero) nem contra a anterior nem contra a referência aceita; ATENÇÃO (queda pontual de 5 pontos ou mais dentro do ruído) precisa de explicação. A referência só muda quando uma variante entra melhorando sem ATENÇÃO, para barrar deriva acumulada.
  - Régua nova: `v5` = código da `v4` nos 25 casos (limpos 79%, iscas 95%). Durante a medição, dois casos se mostraram injustos e foram corrigidos (py-17: isca numa escrita não atômica, problema legítimo; py-23: o slug descartava ß/ø/ł); as execuções deles foram refeitas na `v5` e na `v6`.
  - `v6` (régua de severidade no prompt): casos limpos 79% → 100% (execuções com MÉDIA/ALTA: 5 de 24 → 0), iscas 95% → 100%, recall e linha exata iguais; problemas plantados continuam MÉDIA/ALTA em 65 de 66 acertos (o O(n²) do py-20 saiu BAIXA uma vez). Custo mediano US$ 0,00064. **Referência atual: `v6`.**
  - `v7` (passo 7, encurtações; o eval ganhou 3 casos prolixos e as métricas `enxuto_ok` e `encurta_ok`): sem regressão contra a `v6` (limpos 100% → 95,8%, uma execução do `Infinity` no ts-12, dentro do ruído). `enxuto_ok` 91,7% (critério da spec ≥ 80%); as 2 falhas propõem eliminar uma variável que dá nome a um passo, que o prompt cita como exemplo (ajuste candidato). `encurta_ok` 81,5% gravado, ~89% depois de corrigir um trecho esperado errado no py-28 (corrigido no manifesto). Custo mediano US$ 0,00076, latência mediana 6,8s. A referência para os achados continua a `v6`; para as métricas de encurtação, a `v7`.
  - Passo 8 (próximos passos, 2026-12-14), resultados em `docs/specs/coderv-com-claude.md` §12: `v8` → `v9` → `v10`, aceita a `v10`. O eval ganhou a métrica `passos_ok` (a validação não precisou cortar nada) e os próximos passos nas transcrições, ao lado dos achados. `v8`, `v9` e `v10` têm 6 repetições (as outras, 3).
  - **`v10` contra a `v6`: o comparador marcou REGRESSÃO em `linha_exata` (98,0% → 96,0%, −2,0 ±2,0), aceita pelo dono com explicação**: em todas as execuções que perderam ponto, o problema plantado foi apontado na linha exata; o que derruba a métrica é um segundo achado, de outro assunto e quase sempre BAIXA, a até 3 linhas dele (ex.: js-05, `.slice(0, n)` na linha 4 ao lado do `.sort` da linha 3), que o avaliador conta como "mirando" o problema. A queda já existia na `v8` (−2,3) e na `v9` (−4,0), que passaram só por ter margem de erro maior. Critério da spec (≥ 95%) atendido.
  - Referências: continuam a `v6` (achados) e a `v7` (encurtações), porque a `v10` entrou com ATENÇÃO/REGRESSÃO explicada.
  - Limitações conhecidas: ~2% dos próximos passos ainda repetem a correção de um achado BAIXA; o js-21 recebe às vezes um `reduce` sobre `Map`, menos legível que o laço.
  - Próximo no eval: **melhorar a régua antes de ajustar mais o prompt**. Com 3 casos prolixos e 8 enxutos, cada ajuste corrigia um caso e mexia em outro. Faltam mais casos de encurtação, casos com contexto e com histórico, e uma `linha_exata` que não puna achado extra vizinho (por exemplo, por problema plantado: o achado mais próximo dele está na linha exata?). Mudar casos ou avaliador muda o harness e pede `--approve-harness`, que só o usuário passa.
  - Comando do eval: `npx tsx --env-file=apps/api/.env apps/api/eval/run-eval.mjs --flow .claude/hillclimb/review --variant vN --model claude-haiku-5-5 --reps 6 --timeout-s 120`. Para aumentar as repetições de uma variante já rodada, rode de novo com `--reps` maior: o runner só executa as que faltam. Ao colar dois comandos de uma vez no Claude Code, não ponha `!` na segunda linha (o shell inverte o código de saída).
- Excluir revisões do histórico e paginar a lista (hoje devolve todas).
- ESLint para TypeScript (hoje TS só passa pela IA).
- Gerar spec a partir dos achados (decidido em 2026-12-14; desenho e análise em `docs/specs/specs-a-partir-dos-achados.md`, branch `feat/specs`; implementação adiada para depois do lançamento).
- Depois do lançamento: limitadores de taxa num armazenamento compartilhado (ex.: o próprio Postgres) para valerem entre instâncias da função; Ruff na função da Vercel.
