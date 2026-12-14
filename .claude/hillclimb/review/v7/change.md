v7: encurtações (passo 7)

- A resposta da IA ganha `shortenings` (título, explicação, antes, depois); o servidor valida: o "antes" existe (define as linhas), o "depois" é menor, sem sobreposição, máximo por profundidade (3/5/8) e, em TS/JS, sem erro de tipo novo.
- Prompt: seção de encurtações (sem mudar comportamento, lista vazia se o código já está enxuto) e linha "Encurtações: no máximo N" no prompt do usuário.
- Harness: 3 casos prolixos sem bug (js-26, ts-27, py-28) com trechos encurtáveis esperados; os 8 casos limpos marcados como enxutos; métricas `enxuto_ok` (nenhuma encurtação nos enxutos; critério da spec ≥ 80%) e `encurta_ok` (trechos esperados cobertos); campos de desempenho `shortenings` e `dropped_shortenings`.
- Comparação contra a v6 só nos 25 casos em comum; as métricas novas não têm base anterior.
