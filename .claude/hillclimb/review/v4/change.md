v4: ferramenta project_history e campo recurring nos achados

- `project_history` só é oferecida quando o projeto já tem revisões; o número de revisões anteriores vai no prompt do usuário (não no system, para não quebrar o cache).
- Achados ganham `recurring: boolean` no schema e uma linha nas instruções; o servidor força false se a IA não consultou o histórico.
- Os casos do eval rodam fora de projeto (sem histórico): a ferramenta não aparece e `recurring` é sempre false. Esta rodada mede só o efeito do campo novo e da linha nova no prompt.
