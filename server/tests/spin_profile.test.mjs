// Roue de la chance, logo réservé aux admins et profil public avec le pays.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { newPlayer, startApi, stopApi } from './helpers.mjs';

before(startApi, { timeout: 120_000 });
after(stopApi);

const SPIN_ITEMS = ['pieces', 'effect', 'frame'];

test('roue : un tour gratuit par jour, puis 150 jetons, et toujours un objet du jeu', async () => {
  const p = await newPlayer();
  const before = (await p.c.get('/me')).data;
  const first = await p.c.post('/act', { type: 'spin', paid: false, item: 'avatar-logo', segment: 6 });
  assert.equal(first.status, 200);
  const prize = first.data.spin;
  assert.ok(Number.isInteger(prize.segment) && prize.segment >= 0 && prize.segment < 8);
  assert.notEqual(prize.item, 'avatar-logo', 'le navigateur ne choisit pas le lot');
  assert.ok(prize.item ? SPIN_ITEMS.some((c) => prize.item.startsWith(c + '-')) : prize.coins > 0);
  if (prize.item) assert.ok(first.data.profile.owned.includes(prize.item), 'le lot est dans l\u2019inventaire');
  assert.equal((await p.c.post('/act', { type: 'spin', paid: false })).status, 400, 'un seul tour gratuit par jour');
  const coins = first.data.profile.coins;
  const paid = await p.c.post('/act', { type: 'spin', paid: true });
  assert.equal(paid.status, 200);
  assert.equal(paid.data.profile.coins, coins - 150 + (paid.data.spin.coins ?? 0));
  assert.ok(before.user);
});

test('objets de la roue et logo : jamais en vente, logo réservé aux admins', async () => {
  const p = await newPlayer();
  assert.equal((await p.c.post('/act', { type: 'buy', item: 'pieces-glace' })).status, 400);
  assert.equal((await p.c.post('/act', { type: 'equip', item: 'avatar-logo' })).status, 400);
  assert.equal((await p.c.post('/act', { type: 'equip', item: 'frame-galaxie' })).status, 400);
  const me = (await p.c.get('/me')).data;
  assert.equal(me.profile.equipped.avatar, 'avatar-cavalier', 'avatar de départ : le cavalier');
});

test('profil public : pays en code ISO, rien de privé', async () => {
  const p = await newPlayer();
  const saved = await p.c.put('/details', { firstName: 'Ilyas', gender: 'm', birthday: '2004-05-01', country: 'MA', city: 'Fès', phone: '+212600000000', contactOk: true, bio: 'Hello' });
  assert.equal(saved.status, 200);
  const other = await newPlayer();
  const pub = await other.c.get(`/players/${p.user.id}`);
  assert.equal(pub.status, 200);
  assert.equal(pub.data.country, 'MA');
  assert.equal(pub.data.name, p.user.name);
  assert.equal(pub.data.avatar, 'avatar-cavalier');
  for (const k of ['email', 'phone', 'birthday', 'city', 'firstName', 'first_name', 'bio']) assert.ok(!(k in pub.data), `${k} reste privé`);
  assert.equal((await other.c.get('/players/pas-un-id')).status, 404);
});
