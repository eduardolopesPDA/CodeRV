#!/bin/sh
# Build na Vercel (buildCommand do vercel.json). A função da API (api/index.ts) é empacotada pela
# própria Vercel; aqui ficam as migrações e o build do front.
set -e

# Migrações só no deploy de produção: um deploy de preview não pode mudar o banco de produção.
# O prisma.config.ts usa a URL direta do Neon (DATABASE_URL_UNPOOLED) quando ela existe.
if [ "$VERCEL_ENV" = "production" ]; then
  (cd apps/api && npx prisma migrate deploy)
fi

# O front chama a API no mesmo endereço, em /api (rewrite do vercel.json).
VITE_API_URL=/api npm run build --workspace=apps/web
