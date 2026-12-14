v9: próximos passos não repetem a correção de um achado

- Prompt: antes de incluir cada próximo passo, comparar com a `suggestion` de cada achado (testes e documentação para um achado continuam valendo); próximos passos não mudam a severidade; "falta validar ou normalizar X" sem origem visível é BAIXA.
- 6 repetições. Iscas 96,2% → 99,7% (py-20 de volta a 1,00); repetições ~3 de 148. `encurta_ok` 83,3% → 77,8%, todo no js-26 (a IA trocou o `reduce` por `total += ...`).
