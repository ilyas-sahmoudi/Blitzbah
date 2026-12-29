'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomManager, cleanName } = require('../rooms');

// Horloge et minuteries contrôlées par le test.
function fakeWorld() {
  let time = 1_000_000;
  let timers = [];
  return {
    manager: new RoomManager({
      now: () => time,
      setTimer: (fn, ms) => { const t = { fn, at: time + ms }; timers.push(t); return t; },
    }),
    advance(ms) {
      time += ms;
      const due = timers.filter((t) => t.at <= time && !t.done);
      timers = timers.filter((t) => !due.includes(t));
      for (const t of due) { t.done = true; t.fn(); }
    },
  };
}

function inbox() {
  const messages = [];
  const send = (m) => messages.push(m);
  send.messages = messages;
  send.last = (type) => [...messages].reverse().find((m) => m.t === type);
  return send;
}

function startGame(world, base = 300, inc = 3) {
  const a = inbox(), b = inbox();
  const created = world.manager.create({ name: 'Ilyas', color: 'w', base, inc }, a);
  const joined = world.manager.join({ code: created.room.code, name: 'Sara' }, b);
  return { room: created.room, a, b, joined };
}

test('créer puis rejoindre une partie', () => {
  const world = fakeWorld();
  const { room, a, b } = startGame(world);
  assert.match(room.code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(a.last('created').color, 'w');
  assert.equal(a.last('start').color, 'w');
  assert.equal(b.last('start').color, 'b');
  assert.equal(b.last('start').white, 'Ilyas');
  assert.equal(b.last('start').black, 'Sara');
});

test('code inconnu, partie pleine, cadence refusée', () => {
  const world = fakeWorld();
  const { room } = startGame(world);
  assert.ok(world.manager.join({ code: 'ZZZZZZ' }, inbox()).error);
  assert.ok(world.manager.join({ code: room.code }, inbox()).error);
  assert.ok(world.manager.create({ base: 7, inc: 0 }, inbox()).error);
});

test('le code se tape en minuscules', () => {
  const world = fakeWorld();
  const a = inbox();
  const { room } = world.manager.create({ color: 'b', base: 0, inc: 0 }, a);
  const r = world.manager.join({ code: room.code.toLowerCase() + ' ' }, inbox());
  assert.equal(r.color, 'w');
});

test('le serveur refuse les coups illégaux et hors tour', () => {
  const world = fakeWorld();
  const { room } = startGame(world);
  assert.ok(room.play('b', 'e7e5', 0).error);          // pas son tour
  assert.ok(room.play('w', 'e2e5', 0).error);          // illégal
  assert.ok(room.play('w', 'e2e4', 3).error);          // désynchronisé
  assert.ok(room.play('w', 'drop table', 0).error);    // illisible
  assert.ok(room.play('w', 'e2e4', 0).ok);
  assert.ok(room.play('b', 'e7e5', 1).ok);
  assert.deepEqual(room.moves, ['e2e4', 'e7e5']);
});

test('les deux joueurs reçoivent le coup', () => {
  const world = fakeWorld();
  const { room, a, b } = startGame(world);
  room.play('w', 'g1f3', 0);
  assert.equal(a.last('move').uci, 'g1f3');
  assert.equal(b.last('move').uci, 'g1f3');
  assert.equal(b.last('move').ply, 1);
});

test('mat du berger', () => {
  const world = fakeWorld();
  const { room, b } = startGame(world);
  const moves = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];
  moves.forEach((m, i) => assert.ok(room.play(i % 2 ? 'b' : 'w', m, i).ok, m));
  assert.equal(room.result, '1-0');
  assert.equal(b.last('end').result, '1-0');
  assert.ok(room.play('b', 'a7a6', 7).error);
});

test('promotion', () => {
  const world = fakeWorld();
  const { room } = startGame(world, 0, 0);
  room.chess.load('8/P7/8/8/8/8/8/k6K w - - 0 1');
  assert.ok(room.play('w', 'a7a8q', 0).ok);
  assert.equal(room.moves[0], 'a7a8q');
});

test('pendule : démarre après le premier coup, incrément, temps écoulé', () => {
  const world = fakeWorld();
  const { room, a } = startGame(world, 60, 0);
  world.advance(10_000);                        // avant le 1er coup : rien ne bouge
  room.play('w', 'e2e4', 0);
  assert.equal(room.clockSnapshot().w, 60_000);
  world.advance(5_000);
  assert.equal(room.clockSnapshot().b, 55_000);
  room.play('b', 'e7e5', 1);
  assert.equal(room.clocks.b, 55_000);
  world.advance(61_000);                        // les blancs ne jouent pas
  assert.equal(room.result, '0-1');
  assert.match(a.last('end').reason, /Temps écoulé pour les Blancs/);
});

test('incrément ajouté après chaque coup sauf le premier', () => {
  const world = fakeWorld();
  const { room } = startGame(world, 180, 2);
  room.play('w', 'e2e4', 0);
  world.advance(1_000);
  room.play('b', 'e7e5', 1);
  assert.equal(room.clocks.b, 181_000);
});

test('abandon et nulle', () => {
  const world = fakeWorld();
  let { room, a } = startGame(world);
  room.resign('b');
  assert.equal(room.result, '1-0');

  ({ room, a } = startGame(world));
  room.offerDraw('w');
  room.declineDraw('b');
  assert.equal(a.last('draw_declined').t, 'draw_declined');
  room.offerDraw('w');
  room.offerDraw('b');
  assert.equal(room.result, '1/2-1/2');
});

test('une proposition de nulle disparaît après un coup', () => {
  const world = fakeWorld();
  const { room } = startGame(world);
  room.offerDraw('b');
  room.play('w', 'e2e4', 0);
  room.offerDraw('w');                       // ne doit pas accepter l'ancienne offre
  assert.equal(room.result, null);
});

test('déconnexion : retour possible pendant 60 s, sinon défaite', () => {
  const world = fakeWorld();
  const { room, a, b, joined } = startGame(world);
  room.disconnected('b');
  assert.equal(a.last('opponent').connected, false);
  world.advance(30_000);
  const back = inbox();
  const r = world.manager.rejoin({ code: room.code, token: joined.player.token }, back);
  assert.equal(r.color, 'b');
  assert.equal(back.last('start').color, 'b');
  assert.equal(a.last('opponent').connected, true);
  world.advance(60_000);
  assert.equal(room.result, null);

  room.disconnected('b');
  world.advance(61_000);
  assert.equal(room.result, '1-0');
});

test('mauvais jeton de reconnexion refusé', () => {
  const world = fakeWorld();
  const { room } = startGame(world);
  assert.ok(world.manager.rejoin({ code: room.code, token: 'x'.repeat(32) }, inbox()).error);
  assert.ok(world.manager.rejoin({ code: room.code, token: 42 }, inbox()).error);
});

test('les parties abandonnées sont supprimées', () => {
  const world = fakeWorld();
  const a = inbox();
  const { room } = world.manager.create({ base: 300, inc: 3 }, a);
  world.advance(31 * 60_000);
  assert.equal(world.manager.rooms.has(room.code), false);
});

test('pseudos nettoyés', () => {
  assert.equal(cleanName('  <b>Ilyas</b>\n ', 'x'), 'bIlyas/b');
  assert.equal(cleanName('', 'Joueur'), 'Joueur');
  assert.equal(cleanName({}, 'Joueur'), 'Joueur');
  assert.equal(cleanName('a'.repeat(50), 'x').length, 20);
});

// ----- discussion, réactions, revanche -----

test('discussion : message nettoyé, envoyé aux deux, gardé pour la reconnexion', () => {
  const world = fakeWorld();
  const { room, a, b } = startGame(world);
  assert.ok(room.say('w', '  Bonne\npartie !  ').ok);
  assert.deepEqual(b.last('chat'), { t: 'chat', from: 'w', name: 'Ilyas', text: 'Bonne partie !' });
  assert.equal(a.last('chat').text, 'Bonne partie !');
  assert.ok(room.say('b', '   ').error);
  assert.equal(room.say('b', 'x'.repeat(500)) && room.chat.at(-1).text.length, 200);
  assert.equal(room.stateFor('w').chat.length, 2);
});

test('discussion : pas avant l\'arrivée de l\'adversaire, et pas trop vite', () => {
  const world = fakeWorld();
  const a = inbox();
  const { room } = world.manager.create({ name: 'A', color: 'w', base: 300, inc: 3 }, a);
  assert.ok(room.say('w', 'allo ?').error);
  const b = inbox();
  world.manager.join({ code: room.code, name: 'B' }, b);
  assert.ok(room.say('w', '1').ok);
  assert.ok(room.say('w', '2').ok);
  assert.ok(room.say('w', '3').ok);
  assert.match(room.say('w', '4').error, /Doucement/);
  world.advance(2000);
  assert.ok(room.say('w', '5').ok);
  assert.ok(room.say('b', 'moi aussi').ok);   // la limite est par joueur
});

test('réactions : seulement celles de la liste', () => {
  const world = fakeWorld();
  const { room, b } = startGame(world);
  assert.ok(room.react('w', 'gg').ok);
  assert.deepEqual(b.last('react'), { t: 'react', from: 'w', key: 'gg' });
  assert.ok(room.react('w', '<script>').error);
});

test('revanche : proposée, acceptée, couleurs inversées', () => {
  const world = fakeWorld();
  const { room, a, b } = startGame(world, 180, 2);
  room.play('w', 'e2e4', 0);
  assert.ok(room.offerRematch('w').error);   // partie pas finie
  room.say('w', 'gg');
  room.resign('b');
  assert.ok(room.offerRematch('w').ok);
  assert.ok(b.last('rematch_offer'));
  const oldCode = room.code;
  assert.ok(room.offerRematch('b').ok);       // accepter = proposer à son tour
  const sa = a.last('start'), sb = b.last('start');
  assert.notEqual(sa.code, oldCode);
  assert.equal(sa.code, sb.code);
  assert.equal(sa.color, 'b');
  assert.equal(sb.color, 'w');
  assert.equal(sb.white, 'Sara');
  assert.equal(sa.base, 180);
  assert.equal(sa.moves.length, 0);
  assert.equal(sa.chat.at(-1).text, 'gg');                  // la discussion continue
  assert.ok(world.manager.rooms.get(sa.code).offerRematch('w').ok);   // double clic : ignoré
  assert.equal(world.manager.rooms.has(oldCode), false);
  // La nouvelle partie se joue normalement, Sara a les blancs.
  const fresh = world.manager.rooms.get(sa.code);
  assert.ok(fresh.play('w', 'e2e4', 0).ok);
  // On peut revenir dans la nouvelle partie avec le nouveau jeton.
  assert.equal(world.manager.rejoin({ code: sa.code, token: sa.token }, inbox()).color, 'b');
});

test('revanche refusée, ou adversaire parti', () => {
  const world = fakeWorld();
  const { room, a, b } = startGame(world);
  room.resign('w');
  room.offerRematch('w');
  room.declineRematch('b');
  assert.ok(a.last('rematch_declined'));
  room.offerRematch('w');
  room.disconnected('b');
  assert.equal(a.last('rematch_declined').left, true);
  assert.match(room.offerRematch('w').error, /quitté/);
});
