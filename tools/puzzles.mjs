// Génère des puzzles « mat en 1, 2 ou 3 » en faisant jouer le moteur contre lui-même.
// Usage : node tools/puzzles.mjs <nombre par catégorie> <fichier de sortie>
import { readFileSync, writeFileSync } from 'node:fs';

const bytes = readFileSync(new URL('../web/public/engine.wasm', import.meta.url));
let memory;
const view = () => new DataView(memory.buffer);
const wasi = {
  environ_get: () => 0,
  environ_sizes_get: (c, s) => { view().setUint32(c, 0, true); view().setUint32(s, 0, true); return 0; },
  clock_time_get: (_i, _p, out) => { view().setBigUint64(out, BigInt(Date.now()) * 1000000n, true); return 0; },
  fd_close: () => 0, fd_seek: () => 0, fd_write: () => 0,
  proc_exit: (c) => { throw new Error('exit ' + c); },
  random_get: (p, l) => { crypto.getRandomValues(new Uint8Array(memory.buffer, p, l)); return 0; },
};
const { instance } = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: wasi });
const ex = instance.exports; memory = ex.memory; ex._initialize();
function callJson(fn, moves, ...args) {
  const data = new TextEncoder().encode(moves.join(' ') + '\0');
  const ptr = ex.alloc(data.length);
  new Uint8Array(memory.buffer, ptr, data.length).set(data);
  const res = ex[fn](ptr, ...args); ex.dealloc(ptr);
  const out = new Uint8Array(memory.buffer, res); let e = 0; while (out[e]) e++;
  return JSON.parse(new TextDecoder().decode(out.subarray(0, e)));
}
const state = (m) => callJson('game_state', m);
const best = (m, lvl) => callJson('best_move', m, lvl);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const want = Number(process.argv[2] || 30);
const found = { 1: [], 2: [], 3: [] };
const seen = new Set();
let games = 0;
while ((found[1].length < want || found[2].length < want || found[3].length < want) && games < 3000) {
  games++;
  const moves = [];
  let st = state(moves);
  while (st.status === 'ongoing' && moves.length < 160) {
    const m = moves.length < 6 || Math.random() < 0.12 ? pick(st.legal) : best(moves, 0).move;
    moves.push(m); st = state(moves);
  }
  if (st.status !== 'checkmate') continue;
  for (const n of [1, 2, 3]) {
    if (found[n].length >= want) continue;
    const start = moves.length - (2 * n - 1);
    if (start < 10) continue;
    const prefix = moves.slice(0, start);
    const key = prefix.join(' ');
    if (seen.has(key)) continue;
    // forcé ? le moteur (niveau 1) doit voir exactement ce mat
    const b = best(prefix, 1);
    if (b.mate !== n) continue;
    // solution complète, attaquant et défenseur joués par le moteur
    const line = []; let cur = [...prefix];
    for (let i = 0; i < 2 * n - 1; i++) { const r = best(cur, 1); line.push(r.move); cur.push(r.move); }
    if (state(cur).status !== 'checkmate') continue;
    seen.add(key);
    found[n].push({ id: `m${n}-${found[n].length + 1}`, mate: n, moves: prefix, solution: line });
    process.stderr.write(`partie ${games} : ${found[1].length}/${found[2].length}/${found[3].length}\n`);
    writeFileSync(process.argv[3], JSON.stringify([...found[1], ...found[2], ...found[3]]));
  }
}
