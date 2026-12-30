// Étape 5 : Elo selon le niveau, parties contre l'IA, classement et historique.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { AI_LEVELS, BOT_ELO, botId, botLevel, DEFAULT_ELO, kFactor, newElo } from '../../shared/elo.ts';
import { BASE, client, newPlayer, startApi, stopApi } from './helpers.mjs';

before(startApi, { timeout: 120_000 });
after(stopApi);

const SCHOLAR = ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7'];           // les Blancs matent
const FOOL = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];                                      // les Noirs matent
const game = (p, extra) => p.c.post('/act', { type: 'game', mode: 'ai', level: 3, color: 'w', helped: false, moves: SCHOLAR, win: true, ...extra });

test('calcul : partie de placement (K = 400), puis 40, puis 20 après 30 parties, puis 10 au-dessus de 2400', () => {
  assert.deepEqual([kFactor(800, 0), kFactor(1200, 1), kFactor(1200, 29), kFactor(1200, 30), kFactor(2401, 50)], [400, 40, 40, 20, 10]);
  assert.equal(newElo(800, 0, 800, 1), 1000, 'placement gagné : +200');
  assert.equal(newElo(800, 0, 800, 0), 600, 'placement perdu : -200');
  assert.equal(newElo(800, 0, 800, 0.5), 800);
  assert.equal(newElo(1200, 1, 1200, 1), 1220);
  assert.equal(newElo(1200, 30, 1200, 0), 1190);
  assert.equal(newElo(100, 5, 100, 0), 100, 'jamais sous 100');
  assert.equal(DEFAULT_ELO, 800);
  assert.deepEqual(BOT_ELO, [250, 400, 600, 800, 1000, 1250, 1600]);
  assert.equal(AI_LEVELS.length, BOT_ELO.length);
});

test('IA : 7 niveaux, et les anciennes parties (4 niveaux) gardent leur nom', () => {
  assert.deepEqual([botId(0), botId(6), botLevel('ia:4'), botLevel('ia:7'), botLevel('u1')], ['ia:0', 'ia:6', 4, null, null]);
  assert.deepEqual(['bot:0', 'bot:1', 'bot:2', 'bot:3'].map((id) => AI_LEVELS[botLevel(id)]), ['Facile', 'Moyen', 'Difficile', 'Expert']);
});

test('tout le monde commence à 800, en ligne et contre l\u2019IA, sans niveau à choisir', async () => {
  for (const level of [undefined, 400, 1600]) {
    const { user } = await newPlayer(level ? { level } : {});
    assert.deepEqual([user.elo, user.aiElo, user.ratedGames, user.aiRatedGames, user.needLevel], [800, 800, 0, 0, false]);
  }
});

test('contre l\u2019IA : placement, défaite, puis historique avec l\u2019Elo IA après chaque partie', async () => {
  const p = await newPlayer();
  const win = await game(p);                                  // IA Moyen (800)
  assert.deepEqual(win.data.elo, { elo: 1000, delta: 200, rated: true }, 'la 1re partie place le joueur');
  const loss = await game(p, { moves: FOOL, win: false });
  assert.equal(loss.data.elo.delta, newElo(1000, 1, 800, 0) - 1000);
  const now = 1000 + loss.data.elo.delta;

  const { user } = (await p.c.get('/me')).data;
  assert.deepEqual([user.aiElo, user.aiRatedGames, user.aiGames, user.aiWins, user.aiLosses], [now, 2, 2, 1, 1]);
  assert.deepEqual([user.elo, user.ratedGames, user.games], [800, 0, 0], 'le classement en ligne ne bouge pas');
  const games = (await p.c.get('/games')).data;
  assert.deepEqual(games.map((g) => [g.result, g.reason, g.black_id, g.kind, g.elo_after]),
    [['0-1', 'échec et mat', 'ia:3', 'ai', now], ['1-0', 'échec et mat', 'ia:3', 'ai', 1000]]);
});

test('avec les Noirs, le delta est du bon côté', async () => {
  const p = await newPlayer();
  const r = await game(p, { color: 'b', level: 6, moves: FOOL, win: true });
  assert.equal(r.data.elo.delta, newElo(800, 0, 1600, 1) - 800);
  const [g] = (await p.c.get('/games')).data;
  assert.deepEqual([g.white_id, g.white_delta, g.black_delta], ['ia:6', 0, r.data.elo.delta]);
});

test('abandon ou temps perdu : défaite classée', async () => {
  const p = await newPlayer();
  assert.equal((await game(p, { moves: SCHOLAR.slice(0, 4), win: false })).data.elo.delta, -200);
  assert.equal((await game(p, { moves: SCHOLAR.slice(0, 4), win: false, timeout: true })).data.elo.rated, true);
  assert.deepEqual((await p.c.get('/games')).data.map((g) => g.reason), ['temps écoulé', 'abandon']);
});

test('pas d\u2019Elo : avec aide, victoire non prouvée, ou même partie renvoyée', async () => {
  const p = await newPlayer();
  assert.deepEqual((await game(p, { helped: true })).data.elo, { elo: 800, delta: 0, rated: false });
  assert.equal((await game(p, { moves: SCHOLAR.slice(0, 4), win: true })).data.elo.rated, false);
  const q = await newPlayer();
  assert.equal((await game(q)).data.elo.delta, 200);
  assert.equal((await game(q)).data.elo.rated, false);
  assert.equal((await q.c.get('/me')).data.user.aiElo, 1000);
});

test('classements séparés : IA et en ligne, triés par Elo, seulement après une partie classée', async () => {
  const strong = await newPlayer();
  const weak = await newPlayer();
  const none = await newPlayer();
  await game(none, { helped: true });
  await game(strong, { level: 6 });
  await game(weak, { moves: FOOL, win: false });
  const { top, me, mode } = (await weak.c.get('/leaderboard?mode=ai')).data;
  assert.equal(mode, 'ai');
  const ids = top.map((r) => r.id);
  assert.ok(ids.indexOf(strong.user.id) >= 0 && ids.indexOf(strong.user.id) < ids.indexOf(weak.user.id));
  assert.ok(!ids.includes(none.user.id), 'une partie non classée ne suffit pas');
  assert.deepEqual([...top].sort((a, b) => b.elo - a.elo).map((r) => r.elo), top.map((r) => r.elo));
  assert.equal(me.rank, top.find((r) => r.id === weak.user.id).rank);
  assert.equal((await none.c.get('/leaderboard?mode=ai')).data.me, null);
  const online = (await weak.c.get('/leaderboard')).data;
  assert.equal(online.mode, 'online');
  assert.ok(!online.top.some((r) => r.id === strong.user.id || r.id === weak.user.id), 'les parties contre l\u2019IA ne comptent pas en ligne');
  assert.equal(online.me, null);
});

// Partie rapide en ligne : deux joueurs réels par WebSocket.
function open(p, path) {
  const ws = new WebSocket(BASE.replace('http', 'ws') + path, { headers: { Cookie: p.c.cookie } });
  const seen = [];
  const waiting = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    seen.push(m);
    for (const w of [...waiting]) if (w.t === m.t) { waiting.splice(waiting.indexOf(w), 1); w.done(m); }
  };
  const wait = (t) => {
    const old = seen.find((m) => m.t === t);
    if (old) return Promise.resolve(old);
    return new Promise((done, fail) => { waiting.push({ t, done }); setTimeout(() => fail(new Error('pas reçu : ' + t)), 10_000).unref(); });
  };
  const ready = new Promise((done, fail) => { ws.onopen = done; ws.onerror = () => fail(new Error('WebSocket refusé')); });
  return { ready, wait, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
}

test('en ligne : partie classée, Elo des deux joueurs et historique', async () => {
  const a = await newPlayer({ level: 800 });
  const b = await newPlayer({ level: 800 });
  const la = open(a, '/lobby'), lb = open(b, '/lobby');
  await Promise.all([la.ready, lb.ready]);
  la.send({ t: 'queue', base: 300, inc: 3 });
  lb.send({ t: 'queue', base: 300, inc: 3 });
  const [ma] = await Promise.all([la.wait('match'), lb.wait('match')]);
  const [white, black] = ma.color === 'w' ? [a, b] : [b, a];
  const rw = open(white, `/play/${ma.code}`), rb = open(black, `/play/${ma.code}`);
  await Promise.all([rw.ready, rb.ready]);
  await Promise.all([rw.wait('state'), rb.wait('state')]);
  rb.send({ t: 'resign' });
  const { result } = await rw.wait('over');
  assert.deepEqual(result.delta, { w: 200, b: -200 }, 'première partie en ligne : placement');
  assert.equal((await white.c.get('/me')).data.user.elo, 1000);
  const loser = (await black.c.get('/me')).data.user;
  assert.deepEqual([loser.elo, loser.ratedGames, loser.aiElo], [600, 1, 800]);
  const [last] = (await black.c.get('/games')).data;
  assert.deepEqual([last.kind, last.elo_after], ['online', 600]);
  [la, lb, rw, rb].forEach((s) => s.close());
});

test('nulle acceptée par l\u2019IA : gardée sans Elo après 20 coups, sinon c\u2019est un abandon', async () => {
  const p = await newPlayer({ level: 800 });
  // quatre pions avancent en même temps des deux côtés : 40 demi-coups sans prise ni répétition
  const line = [];
  const files = ['a', 'c', 'e', 'g'];
  for (const f of files) line.push(`${f}2${f}3`, `${f}7${f}6`);
  for (const f of files) line.push(`${f}3${f}4`, `${f}6${f}5`);
  const tour = [['b1a3', 'b8a6'], ['a3b5', 'a6b4'], ['g1f3', 'g8f6'], ['f1d3', 'f8d6'], ['h1g1', 'h8g8'], ['g1h1', 'g8h8'], ['a1a3', 'a8a6'], ['a3a2', 'a6a7'],
    ['a2a3', 'a7a6'], ['a3a1', 'a6a8'], ['h1f1', 'h8f8'], ['f1h1', 'f8h8']];
  for (const [w, b] of tour) line.push(w, b);
  assert.equal(line.length, 40);
  const r = await game(p, { moves: line, win: null });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.elo, { elo: 800, delta: 0, rated: false });
  const [g] = (await p.c.get('/games')).data;
  assert.deepEqual([g.result, g.reason], ['1/2-1/2', 'nulle acceptée']);
  assert.equal((await game(p, { moves: SCHOLAR.slice(0, 4), win: null })).data.elo.delta, -200, 'trop tôt : abandon (1re partie classée : placement)');
});

test('en ligne : reprendre un coup, refuser, score entre les deux joueurs et revanche', async () => {
  const a = await newPlayer({ level: 800 }), b = await newPlayer({ level: 800 });
  const { code } = (await a.c.post('/games/code')).data;
  const sock = async (p, q = '') => {
    const ws = new WebSocket(BASE.replace('http', 'ws') + `/play/${code}${q}`, { headers: { Cookie: p.c.cookie } });
    const seen = [];
    ws.onmessage = (e) => seen.push(JSON.parse(e.data));
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = () => ko(new Error('refusé')); });
    // attend un message qui convient, à partir du dernier déjà lu
    let at = 0;
    const until = async (f) => {
      for (let i = 0; i < 200; i++) {
        for (; at < seen.length; at++) if (f(seen[at])) return seen[at++];
        await new Promise((r) => setTimeout(r, 25));
      }
      throw new Error('pas reçu : ' + f + '\n' + JSON.stringify(seen.slice(-4)));
    };
    return { until, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
  };
  const sa = await sock(a, '?create=1&base=300&inc=0');
  const sb = await sock(b);
  const state = await sa.until((m) => m.t === 'state' && m.phase === 'playing');
  assert.deepEqual(state.score, { w: 0, b: 0 });
  let [w, bl] = state.you === 'w' ? [sa, sb] : [sb, sa];

  w.send({ t: 'move', move: 'e2e4' }); await bl.until((m) => m.t === 'move' && m.ply === 1);
  bl.send({ t: 'move', move: 'e7e5' }); await w.until((m) => m.t === 'move' && m.ply === 2);
  // les Blancs reprennent e4 : la réponse des Noirs part aussi
  w.send({ t: 'takeback' }); assert.equal((await bl.until((m) => m.t === 'takeback')).from, 'w');
  bl.send({ t: 'takeback' }); assert.deepEqual((await w.until((m) => m.t === 'state')).moves, []);
  w.send({ t: 'move', move: 'd2d4' }); await bl.until((m) => m.t === 'move' && m.move === 'd2d4');
  // refus : rien ne bouge
  w.send({ t: 'takeback' }); await bl.until((m) => m.t === 'takeback');
  bl.send({ t: 'takeback-decline' }); assert.equal((await w.until((m) => m.t === 'takeback-declined')).by, 'b');
  bl.send({ t: 'move', move: 'd7d5' }); await w.until((m) => m.t === 'move' && m.move === 'd7d5');
  // un seul coup repris quand l'adversaire n'a pas encore répondu
  bl.send({ t: 'takeback' }); await w.until((m) => m.t === 'takeback');
  w.send({ t: 'takeback' }); assert.deepEqual((await bl.until((m) => m.t === 'state')).moves, ['d2d4']);

  bl.send({ t: 'resign' });
  assert.deepEqual((await w.until((m) => m.t === 'over')).score, { w: 1, b: 0 });
  w.send({ t: 'rematch' }); bl.send({ t: 'rematch' });
  const again = await w.until((m) => m.t === 'state' && m.phase === 'playing');
  assert.equal(again.you, 'b', 'couleurs échangées');
  assert.deepEqual(again.score, { w: 0, b: 1 }, 'le point suit le joueur');
  sa.close(); sb.close();
});
