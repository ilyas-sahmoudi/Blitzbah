// Prépare la base locale puis lance l'API en local (port 8787).
import { spawnSync, spawn } from 'node:child_process';

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false' };

// stdin fermé : wrangler applique les migrations sans poser de question
const migrate = spawnSync(npx, ['wrangler', 'd1', 'migrations', 'apply', 'shmd-chess', '--local'],
  { stdio: ['ignore', 'inherit', 'inherit'], env, shell: process.platform === 'win32' });
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

spawn(npx, ['wrangler', 'dev', '--port', '8787', '--ip', '127.0.0.1'],
  { stdio: 'inherit', env, shell: process.platform === 'win32' }).on('exit', (code) => process.exit(code ?? 0));
