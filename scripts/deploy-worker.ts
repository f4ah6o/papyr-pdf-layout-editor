import { rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';

type DeployTarget = 'preview' | 'production';

const appRoot = resolve(dirname(new URL(import.meta.url).pathname), '..');

async function main(): Promise<void> {
  const target = normalizeTarget(process.argv[2]);
  const configPath = await writeTempWranglerConfig(target);
  try {
    await run('pnpm', ['exec', 'wrangler', 'deploy', '-c', configPath], appRoot);
  } finally {
    await rm(dirname(configPath), { recursive: true, force: true });
  }
}

function normalizeTarget(value: string | undefined): DeployTarget {
  if (value === 'preview' || value === 'production') return value;
  throw new Error('Usage: tsx scripts/deploy-worker.ts <preview|production>');
}

async function writeTempWranglerConfig(target: DeployTarget): Promise<string> {
  const accountId = requiredEnv('CLOUDFLARE_ACCOUNT_ID');
  const name = target === 'preview' ? 'papyr-pdf-layout-editor-preview' : 'papyr-pdf-layout-editor';
  const dir = await import('node:fs/promises').then((fs) =>
    fs.mkdtemp(join(tmpdir(), 'papyr-pdf-layout-editor-'))
  );
  const configPath = join(dir, 'wrangler.toml');
  await writeFile(
    configPath,
    [
      'main = "./src/worker.ts"',
      'compatibility_date = "2026-05-29"',
      `name = "${name}"`,
      `account_id = "${accountId}"`,
      'workers_dev = false',
      '',
      '[assets]',
      'directory = "./dist/client"',
      'binding = "ASSETS"',
      'run_worker_first = ["/api/*"]',
      'html_handling = "auto-trailing-slash"',
      'not_found_handling = "single-page-application"',
      ''
    ].join('\n')
  );
  return configPath;
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

async function run(cmd: string, args: string[], cwd: string): Promise<void> {
  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(cmd, args, { cwd, env: process.env, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`${cmd} ${args.join(' ')} failed with exit code ${code ?? 'null'}`));
    });
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
