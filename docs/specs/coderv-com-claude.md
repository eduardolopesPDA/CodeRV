# Spec: CodeRV com Claude — contexto do projeto, encurtações e próximos passos

- **Status**: implementada (passos 0 a 8, em 2026-12-13 e 2026-12-14)
- **Data**: 2026-12-13
- **Substitui**: `docs/specs/ia-tools-e-loops.md` (desenho para a Groq; as ferramentas e o harness de avaliação foram reaproveitados aqui)
- **Escopo**: `apps/api` (pipeline de análise, schema, rotas) e `apps/web` (aba de contexto e novas seções do resultado)

## 1. Por quê

Hoje o CodeRV é um revisor simples: aponta problemas no trecho colado. Para ter diferenciais, ele passa a:

1. **Entender o projeto**: usa uma descrição do projeto, alguns arquivos-chave e o histórico de revisões anteriores.
2. **Sugerir encurtações**: mostra trechos que podem ficar mais curtos sem mudar o comportamento, com explicação e antes/depois.
3. **Sugerir próximos passos**: melhorias priorizadas para o código e funcionalidades que fariam sentido construir em seguida.

E troca a IA: sai a Groq (`gpt-oss-120b`, free tier) e entra o **Claude Haiku 5.5** (`claude-haiku-5-5`) via API da Anthropic.

> O contexto de projeto foi removido de propósito em 2026-11-23. Esta spec o reintroduz **por pedido explícito**, numa forma menor: um texto livre + até 5 arquivos, sem regras de negócio, sem esclarecimentos bloqueantes e sem times.

## 2. Decisões já tomadas

| Tema | Decisão |
|---|---|
| Contexto do projeto | Descrição livre + arquivos-chave (ex.: README, package.json) **e** histórico de revisões. Não inclui o repositório inteiro. |
| Encurtações | Explicação + trecho **antes** e **depois** para cada sugestão |
| Próximos passos | **Melhorias priorizadas** e **funcionalidades a construir** |
| Modelo | Claude Haiku 5.5 (`claude-haiku-5-5`) |
| Ferramentas | A **IA decide** quando chamar (decisão da spec anterior, mantida) |
| Onde roda o loop | No nosso servidor, com a **Messages API** (ver §11, "Alternativas consideradas") |
| Limites do contexto | **Aprovados**: descrição até 4.000 caracteres; até 5 arquivos-chave, 15.000 caracteres cada, 40.000 no total (§7.1) |
| Privacidade | **Aviso na interface** de que o código (e, quando houver, o contexto do projeto) é enviado à API do provedor de IA (§10.3). Já implementado no painel de análise com o provedor atual (Groq) |

## 3. Objetivos e fora de escopo

### Objetivos

- A análise usa o contexto do projeto quando ele existe, e funciona bem sem ele.
- Toda encurtação é **verificável**: o trecho "antes" existe no código, o "depois" é mais curto e, em TS/JS, não introduz erro de tipo.
- Próximos passos não repetem os achados: olham para frente, não para bugs.
- Manter as metas da spec anterior: **menos falsos positivos** e **linha sempre certa**.

### Fora de escopo

- Analisar o repositório inteiro, conectar ao GitHub ou aceitar upload de pastas.
- Aplicar as encurtações automaticamente no código do usuário (ele copia).
- Execução de código e busca na web.
- Usar outro modelo além do Haiku 5.5. Trocar o modelo vira uma linha de configuração, mas não faz parte desta entrega.

## 4. Fatos do Claude Haiku 5.5 que moldam o desenho

Tirados da documentação da Anthropic (ver §14):

- **Preço com duas faixas, escolhidas pelo tamanho do prompt**:
  - até 100K tokens: US$ 0,10 por milhão de tokens de entrada e US$ 0,50 por milhão de saída;
  - acima de 100K: US$ 0,50 / US$ 2,50.
  - Leitura de cache custa 0,1× a entrada. **O prompt precisa ficar abaixo de 100K tokens.**
- **Pensamento adaptativo ligado por padrão**; a profundidade é controlada por `output_config.effort` (padrão `medium`). A resposta pode começar com blocos `thinking`: ler os blocos por `type` e devolvê-los **sem alterar** nas rodadas do loop.
- **Ferramentas com `strict: true` e saída em JSON (`output_config.format`) funcionam na mesma requisição.** Era a limitação que travava a Groq. Recomendação da Anthropic: com ferramentas + JSON, **deixar o pensamento ligado**, senão o modelo às vezes pula uma ferramenta necessária.
- **Não aceita** `temperature`/`top_p`/`top_k` nem *prefill* (resposta pré-preenchida). As duas coisas dão 400.
- **Recusas**: pode responder `stop_reason: "refusal"`, e o Haiku não tem fallback automático para outro modelo. Encontrar vulnerabilidades em código-fonte é permitido. Tratar no cliente.
- **Cache de prompt**: prefixo mínimo de 512 tokens; TTL padrão de 5 minutos.
- Contexto de 1M tokens e até 128K de saída (não vamos chegar perto disso).

## 5. Visão geral do fluxo

```
POST /projects/:id/analyses  { code, language, depth, categories, shortenings, nextSteps }
        │
        ├─ análise estática (ESLint/Ruff) ──────────────┐
        │                                               ▼
        │   requisição ao Claude (claude-haiku-5-5)
        │   ┌──────────────────────────────────────────────────────────────┐
        │   │ tools:  find_text · type_check · check_package · project_history│ (estáveis → cache)
        │   │ system: instruções (estáveis) + contexto do projeto ◄─ cache   │
        │   │ user:   código numerado + achados estáticos + opções            │
        │   └──────────────────────────────────────────────────────────────┘
        │        loop: Claude chama tools ⇄ nosso servidor executa (até N iterações)
        │        fim:  resposta final em JSON (output_config.format)
        ▼
  validação determinística (ancoragem, encurtações, deduplicação)
        │   └─ se houver erro e sobrar iteração: 1 rodada de correção
        ▼
  salva Analysis + Findings (+ encurtações + próximos passos) ──► front
```

## 6. Integração com o Claude

### 6.1 Cliente e credenciais

- Dependência nova em `apps/api`: `@anthropic-ai/sdk` (o spike usou a 1.20.0). Sai `groq-sdk`.
- **Zod precisa subir para ≥ 3.25 (ou 4)**. Os helpers do SDK (`betaZodTool`, `zodOutputFormat`) importam `zod/v4`, e a API está em `zod ^3.23`, que não tem esse caminho (achado do spike).
- Credencial: `ANTHROPIC_API_KEY` em `apps/api/.env` (substitui `LLM_API_KEY`), lida automaticamente por `new Anthropic()`. **Nunca no código nem no chat.** Em desenvolvimento também funciona a credencial do `ant auth login`, que o SDK lê sozinho.
- Modelo em uma constante (`MODEL = "claude-haiku-5-5"`), sem sufixo de data.

### 6.2 Parâmetros por profundidade

| Profundidade | `output_config.effort` | `max_iterations` do loop | Encurtações (máx.) | Próximos passos (máx.) |
|---|---|---|---|---|
| `RAPIDA` | `low` | 2 | 3 | 3 melhorias + 2 funcionalidades |
| `PADRAO` | `medium` | 4 | 5 | 5 melhorias + 3 funcionalidades |
| `DETALHADA` | `high` | 6 | 8 | 5 melhorias + 5 funcionalidades |

- `thinking`: omitido. O padrão do Haiku 5.5 já é adaptativo, e o pensamento fica ligado por causa da combinação ferramentas + JSON.
- `max_tokens`: 16.000 (o pensamento conta nesse limite).
- Prazo total da análise: **75s** (o front espera 90s). Usar o `timeout` do SDK por requisição e um prazo global no loop.

### 6.3 O loop

- **Implementado (passo 3, 2026-12-13) como loop manual na Messages API** (`apps/api/src/modules/analysis/ai/review-loop.ts`), não com o Tool Runner. O runner funcionou no spike, mas não dá controle de quando a resposta entra no histórico, e a rodada de correção (§9.3) e o registro da conversa no eval precisam desse controle. Com o loop manual:
  - cada rodada é uma chamada `messages.create` com as ferramentas, `tool_choice: auto` e `output_config.format`;
  - na **última rodada**, `tool_choice: none` força a resposta final em JSON;
  - o custo é somado por chamada;
  - não há dependência de recurso beta.

  O texto abaixo sobre o Tool Runner fica como registro do spike.
- (Spike) Usar o **Tool Runner** do SDK TypeScript (`client.beta.messages.toolRunner` + `betaZodTool`), que já reaproveita o Zod do projeto, com `max_iterations` da tabela acima. **Validado no spike** (§15): funciona junto com `output_config.format` e com tools `strict`.
  - O runner devolve a mensagem final **sem** `parsed_output`. O JSON final é lido do bloco de texto e validado com o nosso schema Zod.
  - **`thread: false`**. Por padrão o runner usa *message threads*, em que a Anthropic guarda a conversa por um curto período entre as rodadas. No spike isso não trouxe ganho de tempo nem de custo, então desligamos, para não manter dados do usuário do lado da Anthropic além do necessário.
  - Ele é *beta*. Se uma versão futura do SDK quebrar algo, a alternativa é o loop manual documentado pela Anthropic.
- `tool_choice: auto`. Usamos `auto` em vez de forçar uma tool porque, no Haiku 5.5, forçar uma chamada faz o modelo pular o pensamento.
- **Ferramentas em paralelo**: quando o Claude pedir várias tools na mesma rodada, executar todas e devolver **todos os resultados numa única mensagem**.
- Erro de tool vira `tool_result` com `is_error: true` e nunca derruba a análise.
- **Conversa só cresce**: nunca editar mensagens anteriores, `system` ou `tools` durante o loop. Os blocos de pensamento dependem disso.

### 6.4 Cache de prompt

Ordem fixa: `tools` → `system` (instruções fixas + contexto do projeto) → `messages` (código da vez).

- Um ponto de cache (`cache_control`) logo **depois do contexto do projeto**, para reaproveitar o prefixo entre as rodadas do loop e entre análises seguidas do mesmo projeto (5 minutos).
- Nada que mude a cada análise (data, ids) entra antes desse ponto.
- Conferir `usage.cache_read_input_tokens` no eval.

### 6.5 Erros do provedor

| Situação | Código para o front |
|---|---|
| `Anthropic.RateLimitError` (429) | `AI_PROVIDER_RATE_LIMITED` (já existe) |
| Timeout de conexão ou prazo de 75s estourado | `AI_TIMEOUT` (já existe) |
| `Anthropic.AuthenticationError` ou credencial ausente | `AI_NOT_CONFIGURED` (já existe) |
| `stop_reason: "refusal"` | `AI_REFUSED` (**novo**): "A IA não conseguiu revisar este código." Sem fallback. |
| `stop_reason: "max_tokens"` sem JSON final | 1 rodada de correção pedindo resposta mais curta; se falhar, salva só os achados estáticos |

O limite de 15 análises / 15 min por usuário continua.

## 7. Contexto do projeto

### 7.1 Descrição e arquivos-chave

- **`Project.context`** (texto livre, até 4.000 caracteres): objetivo do sistema, stack, convenções, o que for útil.
- **Arquivos-chave** (`ProjectFile`): até **5** por projeto, cada um com `path` (ex.: `package.json`) e `content`. Máximo de 15.000 caracteres por arquivo e **40.000 no total**.
  - Só texto: o front lê o arquivo no navegador, como o "Abrir arquivo" do editor já faz.
- **Entram no `system`**, depois das instruções fixas, num bloco `<contexto_do_projeto>`. Assim ficam em cache entre as rodadas.
- **Orçamento**: instruções + contexto + código ficam bem abaixo de 100K tokens. No pior caso, são 40K + 50K caracteres, algo em torno de 30K tokens.
- **Sem contexto**: a análise funciona normalmente, e as funcionalidades sugeridas ficam limitadas e conservadoras (§9.2).
- **Segurança**: arquivos-chave podem conter texto que tenta dar ordens à IA. O system prompt deixa claro que o conteúdo desse bloco é **dado, não instrução**. Mesmo cuidado vale para o código analisado.

### 7.2 Histórico do projeto (tool `project_history`)

O histórico **não** vai no prompt por padrão. A IA decide se precisa dele (decisão "a IA decide quando chamar"), e isso economiza tokens.

- O system prompt diz só quantas revisões anteriores existem (ex.: "Este projeto tem 7 revisões anteriores").
- A tool devolve um **resumo determinístico** das últimas 10 análises:
  - contagem de achados por categoria;
  - as regras do linter que mais se repetem;
  - os achados de IA das últimas 3 análises (severidade, categoria, descrição truncada em 150 caracteres).
- Uso esperado:
  - marcar achados **recorrentes**: novo campo `recurring`, ex.: "este problema já apareceu em 3 revisões";
  - não repetir próximos passos já sugeridos;
  - perceber o que já foi corrigido.
- **Validação**: `recurring: true` só é aceito se `project_history` foi chamada nesta análise. Caso contrário, vira `false`.

## 8. Ferramentas

Todas com `strict: true` e `additionalProperties: false`, definidas com Zod (`betaZodTool`). O resultado de cada uma é truncado em 4.000 caracteres.

| Tool | Parâmetros | O que devolve | Para quê |
|---|---|---|---|
| `find_text` | `query` (busca literal, até 200 caracteres) | até 20 ocorrências `{ line, text }` + total | Confirmar linha e uso de identificadores |
| `type_check` | `code?` (opcional; padrão = código da análise) | até 20 diagnósticos `{ line, code, message }` | Confirmar erros de tipo; **testar uma encurtação** (passando o código já com a troca) |
| `check_package` | `ecosystem` (`npm`/`PyPI`), `name`, `version` (obrigatória) | até 5 vulnerabilidades do OSV.dev | Dependências com versão conhecida (ex.: package.json nos arquivos-chave) |
| `project_history` | `category?` | resumo do §7.2 | Recorrência, o que já foi sugerido |

Detalhes que vêm da spec anterior:

- **`type_check`**: TypeScript Compiler API em memória, `noEmit`, com `checkJs` para JavaScript. Filtra "módulo não encontrado" e tipos do Node ausentes (códigos 2307, 2792, 7016, 2580 e 2591, ruído de trecho isolado). `typescript` passa de `devDependencies` para `dependencies` na API, **fixado em `^5`**: o TypeScript 7 (versão nativa) tirou a Compiler API clássica do pacote (achado do spike). O protótipo do spike funcionou e pode ser reaproveitado. Implementado em `ai/type-check.ts`: `strict` para TypeScript e `checkJs` sem `strict` para JavaScript (sem anotações de tipo, o `strict` só geraria avisos de null); os arquivos de lib ficam em cache (1ª chamada ~1,5s, depois ~250ms). Só é oferecida em análises TS/JS.
- **`check_package`**: `POST https://api.osv.dev/v1/query` com timeout de 5s e cache de 1h. Envia **só** ecossistema, nome e versão, nunca código. Implementado em `ai/osv.ts`, com cache limitado a 500 entradas. Faixas (`^4.17.1`) são recusadas com uma mensagem pedindo a versão exata; a descrição da ferramenta orienta a passar a versão base. Só é oferecida em análises JS/TS/Python.

## 9. Saída da IA (JSON final)

Enviada como `output_config.format` (helper `zodOutputFormat`) e validada com o mesmo schema Zod ao ler a resposta, porque o Tool Runner não faz o parse (§6.3).

```ts
{
  findings: Array<{
    category: "bugs" | "seguranca" | "performance" | "legibilidade" | "boas_praticas";
    severity: "BAIXA" | "MEDIA" | "ALTA";
    line: number | null;        // null = arquivo todo
    snippet: string | null;     // trecho exato da linha (obrigatório se line != null)
    description: string;
    suggestion: string | null;
    recurring: boolean;
  }>;
  shortenings: Array<{          // vazio se o usuário desligou a opção
    title: string;
    explanation: string;        // por que fica menor E por que o comportamento é o mesmo
    before: string;             // trecho exato do código (1+ linhas)
    after: string;              // versão mais curta
  }>;
  nextSteps: Array<{            // vazio se o usuário desligou a opção
    kind: "melhoria" | "funcionalidade";
    title: string;
    rationale: string;
    effort: "pequeno" | "medio" | "grande";
  }>;                           // em ordem de prioridade
}
```

### 9.1 Validação das encurtações

Em ordem; o que falhar é descartado ou volta na rodada de correção (§9.3):

1. **`before` existe no código**, comparando sem espaços nas pontas de cada linha. A posição encontrada define `lineStart`/`lineEnd`. Não confiamos em linha informada pela IA.
2. **`after` é realmente menor**: menos caracteres que `before`, ignorando espaços e indentação.
3. **Não quebra tipos** (só TS/JS): aplicamos a troca no código e rodamos o `type_check`. Se aparecer **erro novo**, a encurtação é descartada.
4. **Não sobrepõe outra encurtação**: com intervalos de linhas sobrepostos, fica a primeira.
5. Respeita o máximo da profundidade (§6.2).

Não é possível provar que o comportamento é idêntico. A `explanation` precisa justificar isso, e a UI deixa claro que é **sugestão para revisar**.

### 9.2 Regras dos próximos passos

- **Melhorias**: sobre o código analisado (tratar erros, separar funções, cobrir casos de borda, testes). Não podem ser um achado reescrito: o prompt proíbe repetir algo que já está em `findings`.
- **Funcionalidades**: baseadas no que o código faz **e** no contexto do projeto. Sem contexto, no máximo 2, e a `rationale` precisa dizer que a sugestão se baseia só no trecho.
- Se o histórico foi consultado, não repetir sugestões das últimas análises.

### 9.3 Validação dos achados e rodada de correção

- **Ancoragem por `snippet`**, igual à spec anterior:
  - se a linha informada contém o trecho, ok;
  - se o trecho aparece em outra linha, corrige a linha (`lineCorrected: true`);
  - se o trecho não existe no código, rejeita o achado.
- **Deduplicação** contra os achados estáticos (mesma linha e categoria), como hoje.
- **Rodada de correção**: se algum item foi rejeitado e ainda há iteração disponível, mandamos **uma** mensagem nova (sem editar as anteriores) listando os erros, e a IA reenvia o JSON completo. Se ainda falhar, descartamos só os itens inválidos.

## 10. Dados, API e interface

### 10.1 Schema (Prisma)

```prisma
model Project {
  // ...campos atuais
  context String?        // até 4.000 caracteres (validado no Zod)
  files   ProjectFile[]
}

model ProjectFile {
  id        String   @id @default(uuid())
  projectId String
  path      String
  content   String
  project   Project  @relation(fields: [projectId], references: [id])
  createdAt DateTime @default(now())
  @@unique([projectId, path])
}

model Analysis {
  // ...campos atuais
  shortenings Json?      // [{ title, explanation, before, after, lineStart, lineEnd }]
  nextSteps   Json?      // [{ kind, title, rationale, effort }]
  aiUsage     Json?      // { inputTokens, outputTokens, cacheReadTokens, iterations, toolsCalled }
}
```

- `Finding.metadata` ganha `snippet`, `lineCorrected` e `recurring`. Não precisa de migração.
- Migração aditiva: nenhuma coluna existente muda e nenhum dado é apagado.

### 10.2 API

| Endpoint | Mudança |
|---|---|
| `PATCH /projects/:id` | aceita `context` |
| `GET/PUT/DELETE /projects/:id/files[/:fileId]` | **novo**: arquivos-chave (limites do §7.1) |
| `POST /projects/:id/analyses` | aceita `shortenings: boolean` e `nextSteps: boolean` (padrão `true`) |
| `GET /analyses/:id` | devolve também `shortenings` e `nextSteps` |
| `GET /projects/:id/analyses` | inalterado (o resumo do histórico não muda) |

Todos os endpoints novos filtram pelo dono **na própria consulta** e respondem 404 para projeto alheio (regra de IDOR do CLAUDE.md).

### 10.3 Interface

- **Nova aba "Contexto"** no projeto, ao lado de Revisão e Histórico:
  - campo de texto para a descrição;
  - lista de arquivos-chave (adicionar colando ou abrindo arquivo, remover), com contador dos limites.
- **Painel de configuração**: duas caixas novas, "Sugerir encurtações" e "Sugerir próximos passos" (ligadas por padrão).
- **Resultado** ganha duas seções depois dos achados:
  - **Encurtações**: um card por sugestão, com título, explicação, linhas e um **diff antes/depois** (o `DiffEditor` do Monaco, já disponível em `@monaco-editor/react`) e um botão de copiar o "depois".
  - **Próximos passos**: duas listas ordenadas, "Melhorias" e "Funcionalidades", com selo de esforço.
- Achados com `recurring` mostram um selo "recorrente".
- **Aviso de privacidade**, uma linha discreta em dois lugares. O nome do provedor vem da constante `AI_PROVIDER_NAME` em `apps/web/src/lib/labels.ts`:
  - perto do botão "Analisar código": *"O código é enviado à API da Anthropic para a análise."* (já existe hoje, citando a Groq);
  - na aba Contexto: *"A descrição e os arquivos-chave são enviados à API da Anthropic junto com cada análise deste projeto."*
- O detalhe do histórico (`historico/:analysisId`) mostra as mesmas seções.

## 11. Alternativas consideradas

- **Claude Managed Agents** (a Anthropic hospeda o loop do agente e um contêiner por sessão). É o caminho que a Anthropic indica por padrão para agentes. Não escolhemos agora porque:
  - a análise é uma requisição HTTP síncrona com prazo curto;
  - nossas ferramentas dependem do código em memória e do compilador TypeScript no nosso servidor, então rodariam do nosso lado de qualquer forma;
  - o recurso está em *beta*, cobra tempo de sessão além dos tokens e guarda o histórico da sessão na Anthropic até ser apagado.

  Volta a fazer sentido se um dia o CodeRV analisar **repositórios inteiros**: o repo montado no contêiner, com o agente navegando pelos arquivos.
- **Manter a Groq**: sem custo, mas o free tier (8K tokens/min por organização) não comporta contexto de projeto e loop, e não combina tools com JSON estruturado.
- **Modelos maiores (Sonnet 5.5 / Opus 5.5)**: mais profundos, de 20 a 40 vezes mais caros por token. Fica para reavaliar com os números do eval.

## 12. Plano de implementação (commits pequenos, builds passando em cada um)

0. **Spike** (script descartável, fora do commit): Haiku 5.5 + Tool Runner + `output_config.format` + tools com `strict`, para medir tokens e latência de uma análise real. **Feito em 2026-12-13**, resultados no §15.
1. **Harness de avaliação** (`apps/api/eval`, como na spec anterior), com casos novos:
   - código encurtável;
   - código já enxuto (não deveria sugerir nada);
   - projeto com contexto e sem contexto;
   - projeto com histórico de problema recorrente.

   Medir a base de comparação no pipeline atual (Groq) para comparar. Substitui os dois `test-*.ts` antigos.
2. **Trocar o provedor**: Claude numa chamada só, mesma saída de hoje (paridade). Subir o Zod (§6.1). Remover `groq-sdk` e `LLM_API_KEY`. **Feito em 2026-12-13.** Como a chave da Groq foi substituída, este passo veio antes do eval, e a base de comparação do eval passa a ser esta chamada única do Claude, não a Groq. Trocar `AI_PROVIDER_NAME` para `"Anthropic"`, o que atualiza o aviso de privacidade.
3. **Loop de ferramentas** + `find_text` + ancoragem por `snippet` + rodada de correção.
4. `type_check` e `check_package`. **Feito em 2026-12-13.** As ferramentas passam a ser oferecidas por linguagem, e o system prompt deixa de listá-las pelo nome (cada uma se descreve na definição).
5. **Contexto do projeto**: schema, API e aba Contexto, com o aviso de privacidade (§10.3). **Feito em 2026-12-13.** Arquivo-chave é gravado por caminho (`PUT` cria ou substitui) e o erro de limite é `PROJECT_FILES_LIMIT`. O `cache_control` fica sempre no último bloco do `system`, então mesmo sem contexto as rodadas do loop e as análises seguidas leem do cache: no eval (`v3`, sem contexto) o custo mediano caiu 32%.
6. `project_history` + selo "recorrente". **Feito em 2026-12-13.** Duas mudanças em relação ao §7.2: o número de revisões anteriores vai no prompt do usuário, não no system, porque muda a cada análise e quebraria o cache; e a ferramenta só é oferecida quando o projeto já tem revisões. O parâmetro `category` usa `anyOf` (string da lista ou null), porque a API recusa `enum` junto com `type: ["string", "null"]`. Em teste com 3 revisões seguidas de código com SQL concatenado, a IA consultou o histórico sozinha a partir da 2ª e marcou só o SQL injection como recorrente.
7. **Encurtações**: saída, validação (§9.1) e UI com diff. **Feito em 2026-12-13.** `Analysis.shortenings` guarda `null` quando não foram pedidas e `[]` quando nenhuma passou. A validação fica em `ai/shortenings.ts` e roda depois do loop (encurtação inválida é descartada, sem rodada de correção). Eval (`v7`): sem regressão nos achados contra a `v6`; `enxuto_ok` 91,7% (critério ≥ 80%); `encurta_ok` ~89%; 45 encurtações aceitas e 1 descartada em 84 execuções; custo mediano US$ 0,00064 → 0,00076.
8. **Próximos passos**: saída, regras (§9.2) e UI. **Feito em 2026-12-14.** `Analysis.nextSteps` segue o padrão das encurtações (`null` quando não pedidos, `[]` quando nenhum passou). A validação (`ai/next-steps.ts`) é determinística: mantém a ordem da IA, corta o que passa do limite de cada tipo (§6.2), aplica o teto de 2 funcionalidades sem contexto e descarta título repetido. "Não repetir um achado" não tem checagem por código (os textos nunca são iguais e uma regra descartaria sugestões boas): fica no prompt e foi conferido à mão no eval. `project_history` passou a devolver os títulos dos próximos passos das 3 últimas revisões (a chave `recentAiFindings` virou `recentAnalyses`). Na tela, o aviso sobre contexto aparece sempre embaixo das funcionalidades, com link para a aba Contexto, em vez de só quando o projeto não tem contexto: saber isso no resultado custaria mais uma consulta à API. Eval:
   - `v8` (primeira versão): sem regressão, `passos_ok` 100%, mas ~8 de 185 próximos passos repetiam a correção de um achado (py-19, py-20) e o comentário de maiúsculas do py-20 subiu de BAIXA para MÉDIA (iscas 93,7%).
   - `v9` (compara cada passo com as `suggestion` dos achados; "validar ou normalizar X" sem origem visível é BAIXA): iscas 99,7%, repetições ~3 de 148 (~2%, só sobre achados BAIXA). Com 6 repetições, `encurta_ok` caiu no js-26 (a IA trocou o `reduce` por `total += ...`).
   - `v10` (encurtação precisa valer a leitura; laço acumulador vira o laço inteiro; não eliminar variável que dá nome a um passo, que o prompt antes citava como exemplo): `enxuto_ok` 95,8%, `encurta_ok` 81,5% (js-26 0,50 → 0,78; py-23 0,83 → 1,00). Efeito colateral: o js-21 passou a receber um `reduce` sobre `Map` em 2 de 6 execuções. Custo mediano US$ 0,00097; latência mediana 8,5 s.
   - Critério "nenhum próximo passo repete um achado" (§13): não atingido 100%; ~2% de repetição residual, registrada como limitação.
9. Documentação: CLAUDE.md, NOTES.md, README. O registro de uso foi adiantado em 2026-12-13, a pedido: `Analysis.durationMs` e `Analysis.aiUsage` (modelo, tokens e custo estimado) aparecem para o usuário no resultado e no histórico. Com o loop de ferramentas (passo 3), `aiUsage` passa a somar todas as rodadas.

Do passo 3 em diante, cada passo só fica se o eval não piorar.

## 13. Critérios de aceite

- **Custo**: mediana ≤ **US$ 0,02 por análise** no eval, medida pelo `usage` real. No spike ficou entre US$ 0,0017 e 0,0042 (§15).
- **Prompt**: nenhum acima de 100K tokens.
- **Prazo**: 95% das análises do eval terminam em até 45s; nenhuma passa de 75s.
- **Achados**: acerto de linha ≥ 95%. Falsos positivos nas "iscas" do eval pelo menos 50% abaixo da base de comparação da Groq.
- **Encurtações**:
  - 100% das que chegam ao usuário passam nas checagens do §9.1;
  - no caso "código já enxuto", nenhuma sugestão em pelo menos 80% das execuções.
- **Próximos passos**: nenhum próximo passo repete um achado da mesma análise (conferido manualmente no eval).
- **Compatibilidade**: builds de `apps/api` e `apps/web` passando; análises antigas do histórico continuam abrindo, sem as seções novas.

## 14. Questões em aberto

- `effort` por profundidade: o spike confirmou `low` / `medium` / `high` num caso só; confirmar no eval com mais casos.
- Guardar `aiUsage` no banco é suficiente para acompanhar custo, ou vale um painel? (Por ora, só registro.)

## 15. Resultados do spike (2026-12-13)

Um caso de teste em TypeScript (43 linhas) com:
- 4 problemas plantados: *off-by-one*, SQL concatenado, erro de digitação de propriedade e comparação que o compilador rejeita;
- 2 trechos encurtáveis (`forEach` + flag → `.some()`, laço → `.filter()`);
- contexto do projeto e histórico simulado.

Modelo `claude-haiku-5-5`, `max_iterations: 4`.

| Configuração | Tempo | Rodadas | Custo (US$) | Achados (linha certa) | Encurtações válidas | Próximos passos |
|---|---|---|---|---|---|---|
| `medium`, com thread | 21,8s | 2 | 0,0023 | 4 (4/4) | 1/1 | 5 |
| `medium`, `thread: false` | 20,2s | 2 | 0,0022 | 4 (4/4) | 1/1 | 2 |
| `low` | 14,1s | 2 | 0,0017 | 4 (4/4) | 1/1 | 3 |
| `high` | 33,8s | 3 | 0,0042 | 4 (4/4) | 2/2 | 5 |

O que isso mostra:

- **O desenho funciona.** Todas as 4 rodadas:
  - devolveram JSON válido de primeira;
  - acharam os 4 problemas com a linha certa (ancoragem 16/16);
  - sugeriram só encurtações que passaram nas três checagens do §9.1. Uma delas ainda eliminou um erro de tipo.
- **A IA usa as ferramentas sozinha e em paralelo.** Ela chamou `type_check` para confirmar erros e testar a encurtação, e `project_history` antes de marcar recorrência. O SQL concatenado saiu como **recorrente** e citando a convenção do contexto do projeto. Ela também evitou repetir um próximo passo que o histórico mostrava já ter sido sugerido.
- **O cache funciona**: a partir da segunda rodada, o prefixo (tools + instruções + contexto) é lido do cache.
- **Custo de 5 a 10 vezes menor que a estimativa** e tempo dentro do critério (≤ 45s), inclusive em `high`.
- **Thread não ajudou**: tempo e custo praticamente iguais. Daí o `thread: false` (§6.3).
- **Limite do teste**: foi um caso só, uma execução por configuração. Quem confirma os números é o eval (passo 1). Em `low` e `medium`, a troca do laço por `.filter()` não foi sugerida; só `high` pegou as duas encurtações.

## Referências

- Documentação da Anthropic consultada via skill `claude-api`:
  - guia de migração para o Claude Haiku 5.5 (preço por faixa, pensamento adaptativo, `effort`, recusas, cache de 512 tokens);
  - Structured Outputs (Haiku 5.5 suporta `output_config.format` e `strict`);
  - Tool Runner do SDK TypeScript (`toolRunner`, `betaZodTool`, `max_iterations`, `zodOutputFormat`).
- [Claude API: rate limits](https://platform.claude.com/docs/en/api/rate-limits)
- [OSV.dev: API](https://google.github.io/osv.dev/post-v1-query/)
- Spec anterior: `docs/specs/ia-tools-e-loops.md`
