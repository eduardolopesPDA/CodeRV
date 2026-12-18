# CodeRV

O CodeRV é um revisor de código simples: você cria um projeto, cola o código (ou abre um arquivo), escolhe a profundidade e as categorias e recebe uma lista de achados com severidade, linha e sugestão de correção. Ele combina **análise estática** (ESLint/Ruff) com **análise por IA**, e cada revisão fica salva no histórico do projeto.

## Stack

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Monaco Editor + TanStack Query (`apps/web`)
- **Backend**: Node.js + TypeScript + Express (`apps/api`)
- **Banco de dados**: PostgreSQL + Prisma (via Docker Compose)
- **IA**: Claude Haiku 5.5 (`claude-haiku-5-5`), via `@anthropic-ai/sdk`
- **Monorepo**: npm workspaces (`apps/web`, `apps/api`)

## Como funciona

- Cada usuário tem os próprios **projetos**, que servem para agrupar revisões.
- Uma revisão roda um **analisador estático plugável** (ESLint para JavaScript, Ruff para Python — degrada graciosamente se o binário não estiver instalado) e a **revisão da IA**. Um achado da IA na mesma linha e categoria de um achado do linter é descartado como duplicata.
- Cada achado tem **severidade** (alta/média/baixa), **categoria** (bugs, segurança, performance, legibilidade, boas práticas), **linha**, **descrição** e, quando houver, **sugestão**.
- Além dos achados, a IA pode sugerir **encurtações** (trecho antes e depois, conferidas pelo servidor) e **próximos passos** (melhorias para o código e funcionalidades para construir em seguida, em ordem de prioridade). As duas opções ficam ligadas por padrão e podem ser desligadas no painel.
- A aba **Contexto** guarda uma descrição do projeto e até 5 arquivos-chave (README, package.json etc.), enviados à IA junto com cada análise. A IA também consulta o histórico do projeto e marca como **recorrente** um problema que já apareceu antes.
- O **histórico** de cada projeto lista as revisões anteriores; cada uma pode ser reaberta com o código, os achados e as sugestões salvas.
