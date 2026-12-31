// Cadeau pour tous, plateaux offerts et événements (Nouvel An 2027 : en cours fin décembre 2026 / début janvier 2027).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { newPlayer, startApi, stopApi } from './helpers.mjs';

before(startApi, { timeout: 120_000 });
after(stopApi);

const LINE = ['e2e4', 'e7e5', 'g1f3', 'b8c6'];
const NEW_YEAR_LIVE = Date.now() >= Date.UTC(2026, 11, 28) && Date.now() < Date.UTC(2027, 0, 11);

test('cadeau pour tous : 10 000 jetons et 2 000 gemmes, une seule fois', async () => {
  const p = await newPlayer();
  const first = await p.c.get('/me');
  const second = await p.c.get('/me');
  const gifted = [first.data, second.data].filter((d) => d.gift).length;
  // l'inscription a pu déjà le donner : au plus une fois en tout
  assert.ok(gifted <= 1);
  const coins = second.data.profile.coins, gems = second.data.profile.gems;
  assert.ok(coins >= 10000 && gems >= 2000, `jetons ${coins}, gemmes ${gems}`);
  assert.ok(second.data.profile.allGift, 'la date du cadeau est notée');
  const third = (await p.c.get('/me')).data;
  assert.equal(third.profile.coins, coins, 'pas de deuxième cadeau');
  assert.equal(third.gift, undefined);
});

test('plateaux : tous offerts, on les équipe sans les acheter', async () => {
  const p = await newPlayer();
  const eq = await p.c.post('/act', { type: 'equip', item: 'board-sakura' });
  assert.equal(eq.status, 200);
  assert.equal(eq.data.profile.equipped.board, 'board-sakura');
  assert.equal((await p.c.post('/act', { type: 'buy', item: 'board-bois' })).status, 400, 'rien à acheter');
});

test('événement : objectifs comptés pendant l\u2019événement, récompense vérifiée, objet final', { skip: !NEW_YEAR_LIVE }, async () => {
  const p = await newPlayer();
  const claim = (goal) => p.c.post('/act', { type: 'claim', id: `ev:nouvel-an-2027:${goal}` });
  assert.equal((await claim('jouer')).status, 400, 'pas encore 5 parties');
  assert.equal((await claim('final')).status, 400, 'pas tous les objectifs');
  assert.equal((await p.c.post('/act', { type: 'buy', item: 'frame-feux' })).status, 400, 'l\u2019objet de l\u2019événement ne se vend pas');
  let last;
  for (let i = 0; i < 5; i++) {
    last = await p.c.post('/act', { type: 'game', mode: 'ai', level: 0, win: false, helped: false, moves: LINE, color: 'w', base: 0, inc: 0 });
    assert.equal(last.status, 200);
  }
  assert.equal(last.data.profile.progress.ev['nouvel-an-2027'].games, 5);
  const coins = last.data.profile.coins;
  const ok = await claim('jouer');
  assert.equal(ok.status, 200);
  assert.equal(ok.data.profile.coins, coins + 300);
  assert.equal((await claim('jouer')).status, 400, 'une seule fois');
  assert.equal((await claim('inconnu')).status, 400);
  assert.equal((await p.c.post('/act', { type: 'claim', id: 'ev:pas-un-evenement:jouer' })).status, 400);
  assert.equal((await p.c.post('/act', { type: 'equip', item: 'frame-feux' })).status, 400, 'pas encore gagné');
});
