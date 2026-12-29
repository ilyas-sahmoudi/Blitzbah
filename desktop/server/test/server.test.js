'use strict';
// Test de bout en bout : deux vrais clients WebSocket jouent quelques coups.
const test = require('node:test');
const assert = require('node:assert/strict');
const WebSocket = require('ws');

process.env.PORT = '0';
const { server, wss } = require('../server');

function client(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const queue = [], waiters = [];
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    const i = waiters.findIndex((w) => w.type === m.t);
    if (i >= 0) waiters.splice(i, 1)[0].resolve(m); else queue.push(m);
  });
  return {
    ws,
    open: () => new Promise((r) => ws.once('open', r)),
    send: (m) => ws.send(JSON.stringify(m)),
    next: (type) => {
      const i = queue.findIndex((m) => m.t === type);
      if (i >= 0) return Promise.resolve(queue.splice(i, 1)[0]);
      return new Promise((resolve) => waiters.push({ type, resolve }));
    },
  };
}

test('deux clients jouent en ligne', async () => {
  await new Promise((r) => server.listening ? r() : server.once('listening', r));
  const port = server.address().port;
  const a = client(port), b = client(port);
  await Promise.all([a.open(), b.open()]);

  a.send({ t: 'create', name: 'A', color: 'w', base: 300, inc: 3 });
  const created = await a.next('created');
  b.send({ t: 'join', code: created.code, name: 'B' });
  const [sa, sb] = await Promise.all([a.next('start'), b.next('start')]);
  assert.equal(sa.color, 'w');
  assert.equal(sb.color, 'b');

  a.send({ t: 'move', uci: 'e2e4', ply: 0 });
  assert.equal((await b.next('move')).uci, 'e2e4');
  b.send({ t: 'move', uci: 'e2e4', ply: 1 });       // illégal pour les noirs
  assert.match((await b.next('error')).message, /illégal/);

  a.send({ t: 'chat', text: 'Bonne chance !' });
  assert.equal((await b.next('chat')).text, 'Bonne chance !');
  b.send({ t: 'react', key: 'merci' });
  assert.equal((await a.next('react')).key, 'merci');

  b.send({ t: 'resign' });
  assert.equal((await a.next('end')).result, '1-0');

  // Revanche : les deux connexions passent dans la nouvelle partie.
  a.send({ t: 'rematch' });
  await b.next('rematch_offer');
  b.send({ t: 'rematch' });
  const [ra, rb] = await Promise.all([a.next('start'), b.next('start')]);
  assert.equal(ra.color, 'b');
  assert.equal(rb.color, 'w');
  b.send({ t: 'move', uci: 'd2d4', ply: 0 });
  let echo;
  do echo = await a.next('move'); while (echo.uci === 'e2e4');   // coup de la 1re partie encore en file
  assert.equal(echo.uci, 'd2d4');

  a.send('pas du json'.repeat(1));
  a.ws.send('{oops');
  assert.match((await a.next('error')).message, /illisible/);

  a.ws.close(); b.ws.close();
  wss.close(); server.close();
});
