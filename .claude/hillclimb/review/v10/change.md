v10: encurtações que valem a leitura (aceita)

- Prompt de encurtações: troca só de operador ou palavra não conta; laço que só acumula, filtra ou transforma vira o laço inteiro (reduce, filter/map, sum, any/all); não eliminar variável que dá nome a um passo (o exemplo "variáveis intermediárias desnecessárias" saiu do prompt).
- 6 repetições. Contra a v9: `enxuto_ok` 93,8% → 95,8%, `encurta_ok` 77,8% → 81,5% (js-26 0,50 → 0,78; py-23 0,83 → 1,00); js-21 1,00 → 0,67 (reduce sobre Map).
- Contra a v6: REGRESSÃO marcada em `linha_exata` (98,0% → 96,0%, −2,0 ±2,0), aceita pelo dono: o problema plantado sempre foi apontado na linha exata; a métrica cai por um segundo achado, vizinho e de outro assunto, contado como "mirando" o problema. Detalhes em NOTES.md.
