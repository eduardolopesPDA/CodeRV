v6: régua explícita de severidade no system prompt

- ALTA: falha no uso normal ou explorável; MEDIA: bug real com cenário concreto alcançável no próprio código; BAIXA: robustez, estilo, borda improvável, validação defensiva.
- "Falta validar X" só é MEDIA/ALTA quando o código mostra que X vem de fonte não confiável sem validação; origem fora do trecho → BAIXA.
- Comportamento documentado no próprio código não é bug.
- Motivo: nos casos limpos a IA faz sempre as mesmas suspeitas de validação; só a severidade oscila (v5: 4 de 24 execuções limpas com MEDIA, 3 delas em js-21).
- Risco vigiado à parte: rebaixar problemas reais (o recall conta qualquer severidade).

Correção de casos durante a medição (2026-12-13): py-17 (a isca ficava numa escrita não atômica, problema legítimo) e py-23 (o slug descartava ß/ø/ł) tinham defeitos que puniam a IA por achados corretos. Os dois foram corrigidos e as linhas deles foram removidas e medidas de novo tanto na v5 quanto na v6, com o mesmo código de cada variante.
