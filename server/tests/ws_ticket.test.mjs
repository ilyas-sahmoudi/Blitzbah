// Tickets WebSocket : pour la copie du site sur une autre adresse (Vercel),
// le salon et les parties s'ouvrent avec un ticket au lieu du cookie.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { BASE, client, newPlayer, startApi, stopApi } from './helpers.mjs';

before(startApi, { timeout: 120_000 });
after(stopApi);

const WS = BASE.replace('http', 'ws');
const ORIGIN = 'http://localhost:4173';

// Ouvre une WebSocket et attend le premier message (ou le refus).
function open(url, origin = ORIGIN) {
  return new Promise((done) => {
    const ws = new WebSocket(url, { headers: { Origin: origin } });
    const timer = setTimeout(() => { ws.close(); done({ ok: false, why: 'timeout' }); }, 5000);
    ws.onmessage = (e) => { clearTimeout(timer); ws.close(); done({ ok: true, msg: JSON.parse(e.data) }); };
    ws.onerror = () => { clearTimeout(timer); done({ ok: false, why: 'refused' }); };
  });
}

test('ticket : seulement pour un joueur connecté', async () => {
  assert.equal((await client().post('/ws-ticket')).status, 401);
  const p = await newPlayer();
  const r = await p.c.post('/ws-ticket');
  assert.equal(r.status, 200);
  assert.match(r.data.ticket, /^[0-9a-f]{64}$/);
});

test('le salon s\u2019ouvre avec un ticket, une seule fois', async () => {
  const p = await newPlayer();
  const { ticket } = (await p.c.post('/ws-ticket')).data;
  const first = await open(`${WS}/lobby?ticket=${ticket}`);
  assert.equal(first.ok, true);
  assert.equal(first.msg.t, 'hello');
  const again = await open(`${WS}/lobby?ticket=${ticket}`);
  assert.equal(again.ok, false, 'ticket déjà utilisé');
});

test('ticket refusé depuis une adresse non autorisée, ou faux ticket', async () => {
  const p = await newPlayer();
  const { ticket } = (await p.c.post('/ws-ticket')).data;
  assert.equal((await open(`${WS}/lobby?ticket=${ticket}`, 'https://evil.example')).ok, false);
  assert.equal((await open(`${WS}/lobby?ticket=${'0'.repeat(64)}`)).ok, false);
});

test('une partie s\u2019ouvre avec un ticket', async () => {
  const p = await newPlayer();
  const { code } = (await p.c.post('/games/code')).data;
  const { ticket } = (await p.c.post('/ws-ticket')).data;
  const r = await open(`${WS}/play/${code}?create=1&base=300&inc=0&ticket=${ticket}`);
  assert.equal(r.ok, true);
  assert.equal(r.msg.t, 'state');
});
