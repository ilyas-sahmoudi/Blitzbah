// Étape 2 : changement du mot de passe.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { client, newPlayer, startApi, stopApi } from './helpers.mjs';

before(startApi, { timeout: 120_000 });
after(stopApi);

test('il faut être connecté', async () => {
  const r = await client().put('/password', { current: 'x', password: 'nouveau-mdp-1' });
  assert.equal(r.status, 401);
});

test('mauvais mot de passe actuel : 403, la session reste ouverte', async () => {
  const p = await newPlayer();
  const r = await p.c.put('/password', { current: 'faux-mot-de-passe', password: 'nouveau-mdp-1' });
  assert.equal(r.status, 403);
  assert.match(r.data.error, /actuel incorrect/);
  assert.equal((await p.c.get('/me')).status, 200);
});

test('nouveau mot de passe trop court ou identique : refusé', async () => {
  const p = await newPlayer();
  assert.equal((await p.c.put('/password', { current: p.password, password: 'court' })).status, 400);
  const same = await p.c.put('/password', { current: p.password, password: p.password });
  assert.equal(same.status, 400);
  assert.match(same.data.error, /différent/);
});

test('changement réussi : cet appareil reste connecté, les autres non', async () => {
  const p = await newPlayer();
  const other = client();
  assert.equal((await other.post('/login', { email: p.email, password: p.password })).status, 200);
  assert.equal((await other.get('/me')).status, 200);

  const r = await p.c.put('/password', { current: p.password, password: 'nouveau-mdp-1' });
  assert.equal(r.status, 200);
  assert.equal(r.data.signedOut, 1);
  assert.equal((await p.c.get('/me')).status, 200, 'cet appareil reste connecté');
  assert.equal((await other.get('/me')).status, 401, 'l\u2019autre appareil est déconnecté');

  assert.equal((await client().post('/login', { email: p.email, password: p.password })).status, 401, 'ancien refusé');
  assert.equal((await client().post('/login', { email: p.email, password: 'nouveau-mdp-1' })).status, 200, 'nouveau accepté');
});

test('trop d\u2019essais ratés : bloqué (429)', async () => {
  const p = await newPlayer();
  for (let i = 0; i < 8; i++) assert.equal((await p.c.put('/password', { current: 'faux' + i, password: 'nouveau-mdp-1' })).status, 403);
  const r = await p.c.put('/password', { current: p.password, password: 'nouveau-mdp-1' });
  assert.equal(r.status, 429);
});
