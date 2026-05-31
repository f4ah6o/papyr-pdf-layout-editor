# papyr-pdf-layout-editor

Papyr PDF layout editor の公開 demo です。`papyr.mbt` の MoonBit PDF layout
resolver を `@f12o/papyr-moonbit-bridge` 経由で呼び、editor preview と PDF
render output の差をブラウザで確認できます。

## Quick Start

`@f12o/papyr-moonbit-bridge` `2026.5.0` 以降が npm に公開されていることが前提です。

```sh
pnpm install
pnpm run worker:types
pnpm run build
pnpm run dev
```

## Commands

```sh
pnpm run typecheck
pnpm run test
pnpm run e2e
pnpm run worker:types:check
pnpm run deploy:preview:dry-run
pnpm run deploy:dry-run
pnpm run deploy:preview
pnpm run deploy
```

## Cloudflare Workers deploy

`wrangler.jsonc` is the deployment source of truth. The Worker serves the Vite
client from `./dist/client` through the `ASSETS` binding, routes `/api/*` to
`src/worker.ts` first, and falls back to the SPA for client-side routes.

- preview: `papyr-pdf-layout-editor-preview` on workers.dev
- production: `papyr-pdf-layout-editor` on workers.dev

Cloudflare credentials must come from 1Password runtime injection, not plain
GitHub secrets or checked-in env files. Create a 1Password Environment, for
example `papyr-pdf-layout-editor-cloudflare-dev`, with these variables:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Local deploy commands:

```sh
opz run --environment papyr-pdf-layout-editor-cloudflare-dev -- pnpm run deploy:preview:dry-run
opz run --environment papyr-pdf-layout-editor-cloudflare-dev -- pnpm run deploy:preview
opz run --environment papyr-pdf-layout-editor-cloudflare-dev -- pnpm run deploy:dry-run
opz run --environment papyr-pdf-layout-editor-cloudflare-dev -- pnpm run deploy
```

The GitHub Actions workflow validates pushes and pull requests without
Cloudflare credentials. Manual deploys install the 1Password CLI and `opz`, then
run Wrangler through `opz run --environment "$OPZ_ENVIRONMENT"`. Configure the
repository variable `OPZ_ENVIRONMENT` if the 1Password Environment uses another
name. The only GitHub secret expected by the workflow is the 1Password bootstrap
credential `OP_SERVICE_ACCOUNT_TOKEN`; do not add Cloudflare API tokens or
account IDs as GitHub secrets.

Regenerate Worker binding/runtime types after changing `wrangler.jsonc`:

```sh
pnpm run worker:types
```

## Repository Shape

- `src/client/`: Vite client for the editor demo.
- `src/worker.ts`: Cloudflare Worker runtime and resolver API.
- `src/worker-configuration.d.ts`: generated Wrangler Env/runtime types.
- `src/shared/`: sample layout data shared by client, worker tests, and E2E.
- `e2e/`: Playwright checks for the editor workflow.
