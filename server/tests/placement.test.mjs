// Test de niveau : le serveur recorrige les réponses, fixe l'Elo de départ une seule fois,
// et la première partie classée qui suit n'est plus une partie de placement (K normal).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { kFactor, newElo, BOT_ELO } from '../../shared/elo.ts';
import { gradePlacement, nextPlacementQuestion, PLACEMENT_COUNT, PLACEMENT_QUESTIONS, placementElo } from '../../shared/placement.ts';
import { newPlayer, startApi, stopApi } from './helpers.mjs';

before(startApi, { timeout: 120_000 });
after(stopApi);

// Un joueur simulé passe le test : il trouve toutes les questions jusqu'à `skill`, pas au-dessus.
function takeTest(skill) {
  const done = [], answers = [];
  for (let i = 0; i < PLACEMENT_COUNT; i++) {
    const q = nextPlacementQuestion(done, () => 0);
    const ok = q.rating <= skill;
    done.push({ id: q.id, ok });
    answers.push({ id: q.id, move: ok ? q.solution[0] : '' });
  }
  return answers;
}

test('les questions : coups valables, solution parmi les coups légaux, niveaux de 400 à 2000', () => {
  assert.ok(PLACEMENT_QUESTIONS.length >= 25);
  for (const q of PLACEMENT_QUESTIONS) {
    assert.ok(q.solution.length >= 1 && q.solution.every((m) => q.legal.includes(m)), q.id);
    assert.ok(q.rating >= 400 && q.rating <= 2000, q.id);
    assert.ok(q.explain.fr && q.explain.en && q.explain.ar, q.id);
  }
  assert.equal(placementElo([]), 900);
});

test('le test s\u2019adapte : un fort joueur monte, un débutant descend', () => {
  const strong = gradePlacement(takeTest(1700));
  const weak = gradePlacement(takeTest(450));
  assert.ok(strong.elo >= 1500, `fort : ${strong.elo}`);
  assert.ok(weak.elo <= 600, `débutant : ${weak.elo}`);
  assert.equal(gradePlacement(takeTest(9999)).elo, 2000);
  assert.equal(gradePlacement(takeTest(0)).elo, 400);
});

test('réponses refusées : pas 10, question inconnue ou répétée, coup mal écrit', async () => {
  const p = await newPlayer();
  const good = takeTest(1000);
  for (const answers of [good.slice(0, 9), [...good.slice(0, 9), good[0]], [...good.slice(0, 9), { id: 'q99', move: '' }],
    [...good.slice(0, 9), { id: good[9].id, move: 'e2e9' }], 'pas une liste']) {
    assert.equal((await p.c.post('/placement', { answers })).status, 400);
  }
  assert.equal((await p.c.get('/me')).data.user.placementElo, null);
});

test('le test fixe l\u2019Elo de départ (en ligne et contre l\u2019IA), une seule fois', async () => {
  const p = await newPlayer();
  const answers = takeTest(1300);
  const expected = gradePlacement(answers).elo;
  const r = await p.c.post('/placement', { answers });
  assert.equal(r.status, 200);
  assert.equal(r.data.placement.elo, expected);
  assert.deepEqual([r.data.user.elo, r.data.user.aiElo, r.data.user.placementElo], [expected, expected, expected]);
  const again = await p.c.post('/placement', { answers: takeTest(2000) });
  assert.equal(again.status, 409);
  assert.equal((await p.c.get('/me')).data.user.aiElo, expected, 'pas de deuxième essai');
});

test('après le test, la 1re partie classée compte normalement (pas de ±200)', async () => {
  const p = await newPlayer();
  const elo = (await p.c.post('/placement', { answers: takeTest(1300) })).data.user.aiElo;
  const loss = await p.c.post('/act', { type: 'game', mode: 'ai', level: 3, color: 'w', helped: false, win: false,
    moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] });
  assert.equal(loss.status, 200);
  assert.equal(loss.data.elo.delta, newElo(elo, 1, BOT_ELO[3], 0) - elo);
  assert.ok(Math.abs(loss.data.elo.delta) <= kFactor(elo, 1));
});

test('un classement déjà joué garde son Elo', async () => {
  const p = await newPlayer();
  await p.c.post('/act', { type: 'game', mode: 'ai', level: 3, color: 'w', helped: false, win: false, moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] });
  const before = (await p.c.get('/me')).data.user;
  const r = await p.c.post('/placement', { answers: takeTest(1600) });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.aiElo, before.aiElo, 'IA : déjà une partie classée');
  assert.equal(r.data.user.elo, r.data.placement.elo, 'en ligne : rien joué, l\u2019Elo du test');
});
