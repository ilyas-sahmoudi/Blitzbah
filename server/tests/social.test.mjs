// Chat entre amis, blocages, signalements, clans et leurs points.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { newPlayer, startApi, stopApi } from './helpers.mjs';

before(startApi, { timeout: 120_000 });
after(stopApi);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function friends() {
  const a = await newPlayer(), b = await newPlayer();
  assert.equal((await a.c.post('/friends', { name: b.user.name })).status, 200);
  assert.equal((await b.c.post('/friends/accept', { id: a.user.id })).status, 200);
  return [a, b];
}
const SCHOLAR = ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7'];

test('messages privés : seulement entre amis, filtrés, avec non-lus', async () => {
  const [a, b] = await friends();
  const stranger = await newPlayer();
  assert.equal((await stranger.c.post('/chat/messages', { with: a.user.id, text: 'salut' })).status, 403, 'pas ami : refusé');

  const sent = await a.c.post('/chat/messages', { with: b.user.id, text: 'Salut, putain de partie ! www.free-gems.com' });
  assert.equal(sent.status, 200);
  assert.equal(sent.data.message.text, 'Salut, p***** de partie ! [lien]');
  assert.equal((await a.c.post('/chat/messages', { with: b.user.id, text: '   ' })).status, 400, 'message vide');
  assert.equal((await a.c.post('/chat/messages', { with: b.user.id, text: 'trop vite' })).status, 429, 'une seconde entre deux messages');

  const ov = (await b.c.get('/chat')).data;
  assert.deepEqual(ov.dms.map((d) => [d.friendId, d.unread, d.last.mine]), [[a.user.id, 1, false]]);
  const list = (await b.c.get(`/chat/messages?with=${a.user.id}`)).data;
  assert.deepEqual(list.messages.map((m) => [m.from.name, m.text]), [[a.user.name, 'Salut, p***** de partie ! [lien]']]);
  assert.equal((await b.c.get('/chat')).data.dms[0].unread, 0, 'lu après ouverture');
  assert.equal((await stranger.c.get(`/chat/messages?with=${a.user.id}`)).status, 403);
});

test('bloquer : plus d\u2019amitié, plus de messages, plus de demande d\u2019ami', async () => {
  const [a, b] = await friends();
  const blocked = await b.c.post('/block', { id: a.user.id });
  assert.deepEqual(blocked.data.blocked.map((x) => x.id), [a.user.id]);
  assert.equal((await a.c.post('/chat/messages', { with: b.user.id, text: 'coucou' })).status, 403);
  assert.equal((await a.c.post('/friends', { name: b.user.name })).status, 403);
  assert.equal((await b.c.get('/friends')).data.friends.length, 0);
  const un = await b.c.del(`/block/${a.user.id}`);
  assert.deepEqual(un.data.blocked, []);
  assert.equal((await a.c.post('/friends', { name: b.user.name })).status, 200, 'débloqué : on peut se réajouter');
});

test('signaler un message', async () => {
  const [a, b] = await friends();
  const { message } = (await a.c.post('/chat/messages', { with: b.user.id, text: 'message méchant' })).data;
  assert.equal((await b.c.post('/report', { id: a.user.id, messageId: message.id, reason: 'harcelement' })).status, 200);
  assert.equal((await b.c.post('/report', { id: b.user.id, reason: 'autre' })).status, 400, 'pas soi-même');
  assert.equal((await b.c.post('/report', { id: b.user.id === a.user.id ? '' : a.user.id, messageId: 999999 })).status, 404);
  assert.equal((await b.c.get('/admin/reports')).status, 403, 'la liste est réservée à l\u2019admin');
});

test('clans : créer, rejoindre (ouvert ou avec code), chat, chef, quitter', async () => {
  const chef = await newPlayer(), m1 = await newPlayer(), m2 = await newPlayer();
  const tag = 'T' + Date.now().toString(36).slice(-3).toUpperCase();
  assert.equal((await chef.c.post('/clans', { name: 'Admins', tag })).status, 400, 'nom réservé');
  assert.equal((await chef.c.post('/clans', { name: 'Les putes', tag })).status, 400, 'gros mot refusé');
  assert.equal((await chef.c.post('/clans', { name: 'Clan ' + tag, tag: 'x' })).status, 400, 'tag trop court');
  const made = await chef.c.post('/clans', { name: 'Clan ' + tag, tag, emblem: '🦁', color: '#e05252', description: 'On joue tous les soirs', open: false });
  assert.equal(made.status, 200, JSON.stringify(made.data));
  const { clan } = made.data;
  assert.deepEqual([clan.tag, clan.emblem, clan.open, clan.members, made.data.role], [tag, '🦁', false, 1, 'chef']);
  assert.equal((await chef.c.post('/clans', { name: 'Autre ' + tag, tag: tag + 'B' })).status, 409, 'un seul clan par joueur');
  assert.equal((await m2.c.post('/clans', { name: 'Clan ' + tag, tag: 'ZZ' + tag.slice(1, 3) })).status, 409, 'nom déjà pris');

  assert.equal((await m1.c.post('/clans/join', { id: clan.id })).status, 403, 'sur invitation : il faut le code');
  const joined = await m1.c.post('/clans/join', { code: clan.code.toLowerCase() });
  assert.equal(joined.status, 200);
  assert.equal(joined.data.members.length, 2);

  assert.equal((await m2.c.post('/chat/messages', { with: 'clan', text: 'hello' })).status, 403, 'pas membre');
  assert.equal((await m1.c.post('/chat/messages', { with: 'clan', text: 'Salut le clan 🦁' })).status, 200);
  const ov = (await chef.c.get('/chat')).data;
  assert.deepEqual([ov.clan.tag, ov.clan.unread, ov.clan.last.text], [tag, 1, 'Salut le clan 🦁']);
  assert.equal((await chef.c.get('/chat/messages?with=clan')).data.messages.length, 1);

  // réglages réservés au chef
  assert.equal((await m1.c.put('/clans/mine', { open: true })).status, 403);
  assert.equal((await chef.c.put('/clans/mine', { open: true })).data.clan.open, true);
  assert.equal((await m2.c.post('/clans/join', { id: clan.id })).status, 200, 'ouvert : on entre directement');

  assert.equal((await chef.c.post('/clans/kick', { id: m2.user.id })).data.members.length, 2);
  assert.equal((await chef.c.post('/clans/promote', { id: m1.user.id })).data.role, 'membre');
  // le chef (m1) part : l'ancien chef redevient chef ; le dernier qui part ferme le clan
  await m1.c.post('/clans/leave');
  assert.equal((await chef.c.get('/clans/mine')).data.role, 'chef');
  await chef.c.post('/clans/leave');
  assert.equal((await chef.c.get('/clans/mine')).data.clan, null);
  assert.ok(!(await chef.c.get('/clans?q=' + tag)).data.clans.length, 'clan fermé');
});

test('points de clan : victoire classée contre l\u2019IA Confirmé ou plus, et classement des clans', async () => {
  const p = await newPlayer();
  const tag = 'P' + Date.now().toString(36).slice(-3).toUpperCase();
  await p.c.post('/clans', { name: 'Points ' + tag, tag });
  const play = (level) => p.c.post('/act', { type: 'game', mode: 'ai', level, color: 'w', helped: false, moves: SCHOLAR, win: true });
  await play(2);                       // Facile : pas de point
  await wait(50);
  const mine1 = (await p.c.get('/clans/mine')).data;
  assert.equal(mine1.clan.points, 0);
  await p.c.post('/act', { type: 'game', mode: 'ai', level: 5, color: 'w', helped: false, moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'], win: true });
  const mine2 = (await p.c.get('/clans/mine')).data;
  assert.equal(mine2.clan.points, 1, JSON.stringify(mine2.clan));
  assert.equal(mine2.members[0].points, 1);
  const ranking = (await p.c.get('/clans/ranking')).data;
  assert.equal(ranking.me.tag, tag);
  assert.ok(ranking.top.some((c) => c.tag === tag && c.points === 1));
  const lb = (await p.c.get('/leaderboard?mode=ai')).data;
  assert.deepEqual(lb.top.find((r) => r.id === p.user.id)?.clan?.tag, tag, 'le tag du clan apparaît dans le classement');
});
