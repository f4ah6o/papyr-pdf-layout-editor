set shell := ["bash", "-euo", "pipefail", "-c"]

cloudflare_environment := "papyr-pdf-layout-editor-cloudflare-dev"

typecheck:
  pnpm run typecheck

test:
  pnpm run test

build:
  pnpm run build

dev:
  pnpm run dev

dev-opz environment=cloudflare_environment:
  opz run --environment {{environment}} -- pnpm run dev

worker-types:
  pnpm run worker:types

worker-types-check:
  pnpm run worker:types:check

e2e:
  pnpm run e2e

deploy-preview-dry-run environment=cloudflare_environment:
  opz run --environment {{environment}} -- pnpm run deploy:preview:dry-run

deploy-production-dry-run environment=cloudflare_environment:
  opz run --environment {{environment}} -- pnpm run deploy:dry-run

deploy-preview environment=cloudflare_environment:
  opz run --environment {{environment}} -- pnpm run deploy:preview

deploy-production environment=cloudflare_environment:
  opz run --environment {{environment}} -- pnpm run deploy
