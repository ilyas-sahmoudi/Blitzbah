// Lance l'API en local pour les tests, avec sa propre base D1 (dans .wrangler/test),
// séparée de celle de `npm run dev`. Rien ne part sur Cloudflare.
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { skipUpdateCheck } from './no-update-check.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const persist = '.wrangler/test';
const PORT = 8799;
export const BASE = `http://127.0.0.1:${PORT}/api`;
const win = process.platform === 'win32';
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' };

let proc = null;

function kill(p) {
  if (win) spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
  else p.kill();
}

// CI=1 : sans terminal, wrangler attendrait sinon une confirmation qui ne vient jamais.
// Sous Windows, wrangler reste parfois ouvert après avoir fini : on l'arrête dès que tout est appliqué.
function migrate() {
  const names = readdirSync(new URL('../migrations', import.meta.url)).filter((f) => f.endsWith('.sql'));
  return new Promise((done, fail) => {
    const m = spawn('npx', ['wrangler', 'd1', 'migrations', 'apply', 'shmd-chess', '--local', '--persist-to', persist],
      { cwd: root, env, shell: win, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '', over = false;
    const end = (error) => {
      if (over) return;
      over = true; clearTimeout(timer); kill(m);
      if (error) fail(new Error('migrations :\n' + log)); else done();
    };
    const timer = setTimeout(() => end(true), 110_000);
    const read = (d) => {
      log += d;
      if (names.every((n) => log.split('\n').some((l) => l.includes(n) && l.includes('✅')))) end(false);
    };
    m.stdout.setEncoding('utf8').on('data', read);
    m.stderr.setEncoding('utf8').on('data', read);
    m.on('exit', (code) => end(code !== 0));
  });
}

export async function startApi() {
  rmSync(new URL('../.wrangler/test', import.meta.url), { recursive: true, force: true });
  skipUpdateCheck();
  await migrate();
  proc = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', persist],
    { cwd: root, env, shell: win, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  proc.stdout.on('data', (d) => { log += d; });
  proc.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(BASE + '/health')).ok) return; } catch { /* pas encore prêt */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  await stopApi();
  throw new Error('API locale pas démarrée :\n' + log);
}

export async function stopApi() {
  if (!proc) return;
  kill(proc);
  proc = null;
}

// Un « navigateur » minimal : garde le cookie de session entre les requêtes.
export function client() {
  let cookie = '';
  const req = async (method, path, data) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const set = res.headers.get('set-cookie');
    if (set) {
      const value = set.split(';')[0];
      cookie = value.endsWith('=') ? '' : value;
    }
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
  return {
    get: (p) => req('GET', p),
    post: (p, d = {}) => req('POST', p, d),
    put: (p, d = {}) => req('PUT', p, d),
    del: (p) => req('DELETE', p),
    get cookie() { return cookie; },
  };
}

let n = 0;
// Inscription d'un nouveau joueur ; `extra` est fusionné dans le corps (ex. { level: 1200 }).
export async function newPlayer(extra = {}) {
  const c = client();
  const id = `${Date.now().toString(36)}${n++}`;
  const email = `t${id}@test.local`;
  const password = 'motdepasse-1';
  const r = await c.post('/register', { email, name: `T${id}`.slice(0, 20), password, terms: '2026-01-01', profile: {}, ...extra });
  if (r.status !== 200) throw new Error('inscription : ' + JSON.stringify(r.data));
  return { c, email, password, user: r.data.user };
}
