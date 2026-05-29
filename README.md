# papyr-pdf-layout-editor

Papyr PDF layout editor の公開 demo です。`papyr.mbt` の MoonBit PDF layout
resolver を `@f12o/papyr-moonbit-bridge` 経由で呼び、editor preview と PDF
render output の差をブラウザで確認できます。

## Quick Start

`@f12o/papyr-moonbit-bridge` `2026.5.0` 以降が npm に公開されていることが前提です。

```sh
pnpm install
pnpm run build
pnpm run dev
```

## Commands

```sh
pnpm run typecheck
pnpm run test
pnpm run e2e
pnpm run deploy:preview
pnpm run deploy
```

Cloudflare secrets are injected from the configured 1Password environment item.
Do not print secret values; use runtime injection through `opz` / 1Password.

## Repository Shape

- `src/client/`: Vite client for the editor demo.
- `src/worker.ts`: Cloudflare Worker runtime and resolver API.
- `src/shared/`: sample layout data shared by client, worker tests, and E2E.
- `e2e/`: Playwright checks for the editor workflow.
