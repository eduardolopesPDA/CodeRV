# Spec: ferramentas e loop de agente na revisão por IA

- **Status**: **substituída** por [`coderv-com-claude.md`](coderv-com-claude.md) em 2026-12-13 (troca da Groq pelo Claude). Mantida como histórico do desenho.
- **Data**: 2026-11-23
- **Escopo**: `apps/api/src/modules/analysis` (+ um harness de avaliação em `apps/api/eval`)

## 1. Contexto

Hoje cada análise faz **uma única chamada** à Groq (`openai/gpt-oss-120b`): o prompt leva o código com linhas numeradas e os achados estáticos, e a resposta vem em JSON Schema estrito. Problemas observados:

- **Falsos positivos**: a IA aponta problemas que não existem ou exagera a severidade, sem ter como checar a suspeita.
- **Linha errada**: mesmo com as linhas numeradas, às vezes o achado aponta para a linha vizinha. O filtro de duplicatas (`dedupe-ai-findings.ts`) depende da linha, então um erro de linha também deixa duplicatas passarem.
- **Resposta inválida derruba a análise**: se o JSON não passar na validação, a análise inteira falha.

## 2. Objetivos

1. **Menos falsos positivos**: a IA consegue confirmar uma suspeita com ferramentas antes de reportá-la.
2. **Linha sempre certa**: todo achado é ancorado num trecho real do código; a linha é corrigida ou o achado é rejeitado.
3. **A IA decide quando usar as ferramentas** (tool calling de verdade), dentro de um orçamento fixo de chamadas.

### Fora de escopo

- Execução de código e busca na web (inclusive as ferramentas embutidas dos modelos gpt-oss na Groq).
- Trocar de provedor ou sair do free tier.
- Mudanças visíveis na UI (o formato do achado para o front continua o mesmo).

## 3. Restrições

| Restrição | Consequência no desenho |
|---|---|
| Free tier da Groq para `gpt-oss-120b`: 30 req/min, 1K req/dia, **8K tokens/min**, **200K tokens/dia** — **por organização**, não por usuário | Orçamento máximo de **3 chamadas por análise**; resultados de tools truncados; uso de tokens registrado |
| Na Groq, **tool use e Structured Outputs não podem ser usados na mesma chamada** | A saída final não usa `response_format`; ela vem como argumentos de uma tool terminal (`submit_findings`), validada por nós |
| Relatos de `gpt-oss-120b` ignorando tools ou o modo estrito | `tool_choice` controlado pelo orquestrador em cada rodada + validação/reparo em código |
| Timeout atual de 60s por chamada à LLM; o front espera até 90s (`AI_TIMEOUT_MS`) | Prazo total do loop: **75s** |
| Limites existentes: 50k caracteres por código, 15 análises / 15 min por usuário | Mantidos sem alteração |

## 4. Visão geral

```
análise estática (ESLint/Ruff)  ──► prompt inicial (código numerado + achados estáticos)
                                         │
                       ┌─────────────────▼──────────────────┐
                       │ rodada k (k = 1..MAX_ROUNDS)        │
                       │  LLM ──► tool calls                 │
                       │    ├─ find_text / type_check /      │
                       │    │  check_package  → executa,     │
                       │    │  devolve resultado, k+1        │
                       │    └─ submit_findings → valida      │
                       │         ├─ ok → fim                 │
                       │         └─ erros → devolve, k+1     │
                       └─────────────────────────────────────┘
                                         │
                       dedupe contra achados estáticos ──► salva Analysis + Findings
```

A análise estática continua rodando **antes** da IA e indo no prompt: é barata, sempre útil e não vale gastar uma rodada para a IA pedir isso.

## 5. Loop do agente

### 5.1 Orçamento por profundidade

| Profundidade | `MAX_ROUNDS` (chamadas à LLM) | Tools disponíveis |
|---|---|---|
| `RAPIDA` | 1 | só `submit_findings` (forçada) |
| `PADRAO` | 3 | todas |
| `DETALHADA` | 3 | todas |

### 5.2 Regras de cada rodada

- **Rodadas 1 .. MAX_ROUNDS-1**: `tool_choice: "required"`. A IA precisa chamar ao menos uma tool, e pode chamar `submit_findings` direto se não precisar investigar nada.
- **Última rodada**: `tool_choice` força `submit_findings`, e só essa tool é enviada.
- Na mesma rodada, as tools de investigação pedidas pela IA rodam **em paralelo** (`Promise.all`) e todas as respostas voltam na rodada seguinte.
- Se a IA chamar `submit_findings` junto com outras tools na mesma rodada, as outras são ignoradas e o envio é processado.
- Prazo total de **75s**: o timeout de cada chamada é `min(60s, tempo restante)`. Se acabar o tempo antes do envio, a análise falha com `AI_TIMEOUT` (comportamento atual).
- Toda chamada registra no log `usage` (tokens de prompt e de saída), a rodada e as tools chamadas.

### 5.3 Tratamento de erros

| Situação | Comportamento |
|---|---|
| Argumentos de tool inválidos (falha no Zod) | Resultado da tool = `{ "error": "..." }` com a mensagem de validação. Não lança exceção |
| Tool lança exceção ou estoura o timeout | Resultado da tool = `{ "error": "..." }` |
| IA responde texto sem tool call | Conta como rodada; a rodada seguinte força `submit_findings` |
| `submit_findings` com erros e ainda há rodadas | Devolve os erros como resultado da tool; a IA reenvia a **lista completa** |
| `submit_findings` com erros na última rodada | Descarta só os achados inválidos e fica com os válidos |
| A IA nunca envia nada válido | Análise salva apenas com os achados estáticos (registra aviso no log) |
| 429 / limite do provedor | Mesmo comportamento de hoje (`AI_PROVIDER_RATE_LIMITED`) |

## 6. Ferramentas

Todas implementam uma interface comum (`ai/tools/tool.interface.ts`): `name`, `description`, `parameters` (JSON Schema com `additionalProperties: false`), `run(args, ctx)`. O `ctx` traz o código e a linguagem da análise. O **resultado de cada tool é truncado em 2.000 caracteres** para caber no limite de tokens por minuto.

### 6.1 `find_text`

- **Para quê**: confirmar onde um trecho aparece (linha certa) e se um identificador é usado/definido em outro lugar do código.
- **Parâmetros**: `query` (string, 1–200 caracteres, busca literal, sem regex).
- **Retorno**: até 20 ocorrências `{ line, text }`, mais o total.

### 6.2 `type_check`

- **Para quê**: confirmar suspeitas de erro de tipo, propriedade inexistente e afins, com o compilador em vez de "achismo".
- **Linguagens**: `typescript` e `javascript` (com `checkJs`). Para as outras, devolve `{ "error": "linguagem não suportada" }`.
- **Implementação**: TypeScript Compiler API em memória (um `CompilerHost` com um arquivo virtual), `noEmit`.
  - Filtra o ruído de trecho isolado: módulo não encontrado (TS2307 e similares).
  - Como a ferramenta passa a rodar em produção, `typescript` sai de `devDependencies` e vai para `dependencies` em `apps/api`.
- **Parâmetros**: nenhum (checa o código da análise).
- **Retorno**: até 20 diagnósticos `{ line, code, message }`.

### 6.3 `check_package`

- **Para quê**: verificar se uma dependência **com versão conhecida** tem vulnerabilidades publicadas. Na prática, isso só acontece quando o código colado é um manifesto (`package.json`, `requirements.txt`) ou fixa uma versão.
- **Parâmetros**: `ecosystem` (`"npm"` | `"PyPI"`), `name`, `version`. **A versão é obrigatória**: sem versão não dá para saber se a versão usada é afetada, e isso geraria exatamente o tipo de falso positivo que queremos evitar.
- **Implementação**: `POST https://api.osv.dev/v1/query`, com timeout de 5s e cache em memória por `(ecosystem, name, version)` durante 1h.
- **Privacidade**: envia só ecossistema, nome e versão do pacote, nunca o código.
- **Retorno**: até 5 vulnerabilidades `{ id, summary, fixedIn? }`.

### 6.4 `submit_findings` (terminal)

- **Parâmetros**: `findings[]`, cada um com `category`, `severity`, `line` (inteiro ≥ 1 ou `null` para o arquivo todo), `snippet`, `description`, `suggestion` (string ou `null`).
  - `snippet` é o trecho **exato** do código, de 1 linha e até 200 caracteres, onde o problema aparece. Fica obrigatório sempre que `line` não for `null`.
- **Validação**, nesta ordem:
  1. **Zod**: o mesmo schema do achado de hoje, mais `snippet`.
  2. **Ancoragem**, comparando o texto sem espaços nas pontas:
     - Se a linha informada contém o `snippet`, o achado está ok.
     - Se o `snippet` aparece em outra(s) linha(s), a linha é corrigida para a ocorrência mais próxima e o achado recebe `lineCorrected: true`.
     - Se o `snippet` não aparece no código, o achado é **rejeitado** com o erro "trecho não encontrado no código".
- **Depois de aceito**: os achados passam pelo `filterDuplicateAiFindings` (mesma linha e categoria de um achado estático) e são salvos como hoje.
- `snippet` e `lineCorrected` vão para `Finding.metadata`, então não precisa de migração.

## 7. Prompt

Mudanças no `buildSystemPrompt`:

- Explicar cada tool e quando vale usá-la.
- Instrução central: **"Quando não tiver certeza de um problema, confirme com uma ferramenta antes de reportar. Se não conseguir confirmar, não reporte."**
- Exigir o `snippet` exato da linha citada.
- Terminar sempre chamando `submit_findings` uma única vez com a lista completa, inclusive vazia.
- Manter: escrever em pt-BR e não duplicar os achados estáticos.

## 8. Harness de avaliação (`apps/api/eval`)

Precisa existir **antes** das mudanças, para medir a base de comparação.

- **Fixtures**: ~8 casos em `eval/fixtures/*.ts`, cada um com `{ language, code, expected: [{ line, category }], traps: [{ line, why }] }`.
  - `traps` são trechos corretos que parecem suspeitos (iscas de falso positivo).
  - Pelo menos 2 casos em TypeScript (para `type_check`) e 1 manifesto `package.json` com uma versão vulnerável conhecida (para `check_package`).
- **Script**: `npx tsx eval/run.ts [--runs N]`. Chama o pipeline real (`createAnalysis` sem salvar, ou com um projeto de eval) e imprime, por caso e no total:
  - **precisão**: achados da IA que batem com `expected` (mesma linha e categoria) ÷ total de achados da IA;
  - **falsos positivos em iscas**: achados da IA em linhas de `traps`;
  - **acerto de linha**: achados que batem em categoria **e** linha ÷ achados que batem em categoria;
  - **custo**: chamadas por análise, tokens por análise e tools usadas.
- **Orçamento**: ~8 casos × 2 execuções ≈ 30–50K tokens por rodada completa. Rodar em sequência, com pausa para respeitar 8K tokens/min.
- Substitui os scripts soltos `apps/api/test-debug-dedup.ts` e `test-live-dedup.ts`.

## 9. Critérios de aceite

Comparando com a base de comparação medida antes das mudanças (os números-alvo serão calibrados depois de medir essa base):

- Falsos positivos em iscas: **queda de pelo menos 50%**.
- Acerto de linha: **≥ 95%**.
- **100%** das análises com no máximo 3 chamadas (RÁPIDA com 1).
- Nenhuma análise do eval falhando por resposta inválida da IA.
- Mediana de tokens por análise **≤ 7K** (cabe no limite por minuto).
- Builds de `apps/api` e `apps/web` passando; contrato da API e UI inalterados.

## 10. Plano de implementação (commits pequenos)

0. **Spike na Groq** (script descartável, fora do commit) para responder às questões da seção 11.
1. Harness de avaliação + fixtures + medição da base de comparação (sem mudar comportamento).
2. Interface `Tool` + loop do agente com só `submit_findings`, incluindo validação, ancoragem e reparo. Já ataca a linha errada e a falha por JSON inválido.
3. Tool `find_text`.
4. Tool `type_check` (+ `typescript` em `dependencies`).
5. Tool `check_package` (OSV).
6. Ajustes de prompt guiados pelo eval.
7. Documentação: `CLAUDE.md`, `NOTES.md` e os números finais do eval nesta spec.

Cada passo só é mantido se o eval não piorar.

## 11. Questões em aberto (validar no spike)

- O `gpt-oss-120b` na Groq respeita `tool_choice: "required"` e forçar uma função específica? (Há relatos de tools sendo ignoradas.)
- Ele faz chamadas **em paralelo** numa mesma rodada? A doc indica `parallel_tool_calls` com padrão `true`, mas marca paralelo como não suportado no `gpt-oss-20b`.
- `strict: true` na definição da tool é respeitado para os argumentos de `submit_findings`? Se não for, o Zod + reparo cobre, mas o custo em rodadas sobe.
- Os tokens de raciocínio do gpt-oss entram no limite de 8K tokens/min de forma que inviabilize 3 rodadas? Se sim, reduzir `max_completion_tokens` ou ajustar o esforço de raciocínio.
- Vale guardar o rastro do loop (tools chamadas, tokens) na `Analysis` (ex.: `aiTrace Json?`, exige migração) ou basta o log?
- Com o limite por organização, vale uma fila global de chamadas à LLM para evitar 429 com usuários simultâneos?

## Referências

- [Groq — Tool Use](https://console.groq.com/docs/tool-use)
- [Groq — Local Tool Calling](https://console.groq.com/docs/tool-use/local-tool-calling)
- [Groq — Structured Outputs](https://console.groq.com/docs/structured-outputs) (tool use não combina com structured outputs)
- [Groq — Rate limits](https://console.groq.com/docs/rate-limits)
- [Groq — API reference](https://console.groq.com/docs/api-reference)
- [Comunidade Groq — gpt-oss-120b ignorando tools](https://community.groq.com/t/gpt-oss-120b-ignoring-tools/385)
- [OSV.dev — API](https://google.github.io/osv.dev/post-v1-query/)
