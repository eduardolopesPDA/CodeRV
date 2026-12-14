v8: próximos passos (passo 8)

- A resposta da IA ganha `nextSteps` (tipo melhoria/funcionalidade, título, justificativa, esforço), em ordem de prioridade. O servidor (`ai/next-steps.ts`) mantém a ordem, corta o que passa do limite de cada tipo por profundidade (3+2, 5+3, 5+5), no máximo 2 funcionalidades sem contexto do projeto, e títulos repetidos.
- Prompt: seção de próximos passos (melhoria não repete achado; funcionalidade usa o contexto) e linha "Próximos passos: no máximo N melhorias e M funcionalidades" no prompt do usuário. `project_history` devolve os títulos dos próximos passos das 3 últimas revisões.
- Harness: métrica `passos_ok` (a validação não cortou nada); próximos passos nas transcrições, ao lado dos achados, para conferir à mão a repetição de achados; campos `next_steps` e `dropped_next_steps`. Aprovado pelo dono (`--approve-harness`).
- 6 repetições (as 3 últimas rodadas depois, para medir a queda de encurtações da v9). Resultado: sem regressão; `passos_ok` 100%; ~8 de 185 próximos passos repetiam a correção de um achado; py-20 subiu um comentário de BAIXA para MÉDIA (iscas).
