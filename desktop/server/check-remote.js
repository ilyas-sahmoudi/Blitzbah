// Vérifie un serveur déployé : node check-remote.js wss://adresse
const WebSocket = require('ws');
const url = process.argv[2];
function client() {
  const ws = new WebSocket(url);
  const queue = [], waiters = [];
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    const i = waiters.findIndex((w) => w.t === m.t);
    if (i >= 0) waiters.splice(i, 1)[0].r(m); else queue.push(m);
  });
  return {
    ws, open: () => new Promise((r, j) => { ws.once('open', r); ws.once('error', j); }),
    send: (m) => ws.send(JSON.stringify(m)),
    next: (t) => { const i = queue.findIndex((m) => m.t === t); if (i >= 0) return Promise.resolve(queue.splice(i, 1)[0]); return new Promise((r) => waiters.push({ t, r })); },
  };
}
setTimeout(() => { console.error('ECHEC : pas de réponse'); process.exit(1); }, 20000).unref();
(async () => {
  const t0 = Date.now();
  const a = client(), b = client();
  await Promise.all([a.open(), b.open()]);
  a.send({ t: 'create', name: 'Test A', color: 'w', base: 180, inc: 2 });
  const c = await a.next('created');
  console.log('code', c.code);
  b.send({ t: 'join', name: 'Test B', code: c.code });
  await Promise.all([a.next('start'), b.next('start')]);
  a.send({ t: 'move', uci: 'e2e4', ply: 0 });
  console.log('B recoit', (await b.next('move')).uci);
  b.send({ t: 'move', uci: 'e7e5', ply: 1 });
  let reply;
  do reply = await a.next('move'); while (reply.uci === 'e2e4');   // A reçoit aussi son propre coup
  console.log('A recoit', reply.uci);
  a.send({ t: 'chat', text: 'Bonne partie !' });
  console.log('B lit', (await b.next('chat')).text);
  b.send({ t: 'react', key: 'gg' });
  console.log('A voit la réaction', (await a.next('react')).key);
  b.send({ t: 'resign' });
  console.log('fin', (await a.next('end')).reason);
  a.send({ t: 'rematch' });
  await b.next('rematch_offer');
  b.send({ t: 'rematch' });
  const [ra, rb] = await Promise.all([a.next('start'), b.next('start')]);
  console.log('revanche', ra.code, 'A joue', ra.color, 'B joue', rb.color);
  console.log('OK en', Date.now() - t0, 'ms');
  a.ws.close(); b.ws.close();
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
