v3: contexto do projeto no system prompt, em blocos, com ponto de cache

- O system vira blocos: instruções fixas (texto igual ao da v2) e, quando o projeto tem, um bloco <contexto_do_projeto> com descrição e arquivos-chave.
- `cache_control` no último bloco do system: rodadas do loop e análises seguidas reaproveitam o prefixo (tools + system).
- Os casos do eval não têm contexto, então o texto do prompt é o mesmo da v2; esta rodada mede se a mudança de formato e o cache mexem em qualidade ou custo.
