// Essai local : lance le serveur et le site sur ce PC, puis ouvre le navigateur.
// Rien n'est publié : la base est une base d'essai, dans server/.wrangler/essai.
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { skipUpdateCheck } from './server/tests/no-update-check.mjs';

const dir = (p) => fileURLToPath(new URL(p, import.meta.url));
const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' };
const DB = ['--persist-to', '.wrangler/essai'];
const run = (args, cwd) => spawn('npx ' + args.join(' '), { cwd, env, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
const kill = (p) => (process.platform === 'win32' ? spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' }) : p.kill());

const children = [];
const stop = (code = 0) => { children.forEach(kill); process.exit(code); };
process.on('SIGINT', () => stop());

// wrangler reste parfois ouvert après avoir fini : on n'attend que son message de fin
function migrate() {
  const names = readdirSync(dir('server/migrations')).filter((f) => f.endsWith('.sql'));
  return new Promise((done, fail) => {
    const p = run(['wrangler', 'd1', 'migrations', 'apply', 'shmd-chess', '--local', ...DB], dir('server'));
    let log = '', over = false;
    const end = (ok) => { if (over) return; over = true; clearTimeout(timer); kill(p); if (ok) done(); else fail(new Error(log)); };
    const timer = setTimeout(() => end(false), 180_000);
    const applied = (n) => log.split('\n').some((l) => l.includes(n) && l.includes('✅'));
    const read = (d) => {
      log += d;
      const listed = names.filter((n) => log.includes(n));
      if (log.includes('No migrations to apply') || (listed.length > 0 && listed.every(applied))) end(true);
    };
    p.stdout.setEncoding('utf8').on('data', read);
    p.stderr.setEncoding('utf8').on('data', read);
    p.on('exit', (code) => end(code === 0));
  });
}

async function ready(url, p) {
  let log = '';
  p.stdout.on('data', (d) => { log += d; });
  p.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 180; i++) {
    if (p.exitCode !== null) break;
    try { if ((await fetch(url)).ok) return; } catch { /* pas encore prêt */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(url + ' ne répond pas.\n' + log.slice(-1500));
}

try {
  console.log('1/3 Préparation de la base d\'essai (jusqu\'à une minute)...');
  skipUpdateCheck();
  await migrate();
  console.log('2/3 Démarrage du serveur...');
  const api = run(['wrangler', 'dev', '--port', '8787', '--ip', '127.0.0.1', ...DB], dir('server'));
  children.push(api);
  await ready('http://127.0.0.1:8787/api/health', api);
  console.log('3/3 Démarrage du site...');
  const site = run(['vite', '--port', '5173', '--strictPort'], dir('web'));
  children.push(site);
  await ready('http://localhost:5173/', site);
  console.log('\nC\'est prêt : http://localhost:5173\nLaisse cette fenêtre ouverte. Ferme-la pour arrêter.');
  if (!process.argv.includes('--sans-navigateur')) spawn('cmd', ['/c', 'start', 'http://localhost:5173'], { stdio: 'ignore' });
} catch (e) {
  console.error('\nÇa n\'a pas démarré :\n' + e.message);
  stop(1);
}
