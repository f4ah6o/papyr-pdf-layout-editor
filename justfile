set shell := ["bash", "-euo", "pipefail", "-c"]

demo_item := "papyr-pdf-layout-editor-cloudflare-dev"

typecheck:
  pnpm run typecheck

test:
  pnpm run test

build:
  pnpm run build

dev item=demo_item:
  opz run {{item}} -- pnpm run dev

e2e:
  pnpm run e2e

deploy-preview item=demo_item:
  opz run {{item}} -- pnpm run deploy:preview

deploy-production item=demo_item:
  opz run {{item}} -- pnpm run deploy

github-secrets item=demo_item:
  opz github-secret --repo f4ah6o/papyr-pdf-layout-editor {{item}}
