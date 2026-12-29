'use strict';
// Logique des parties en ligne, sans réseau : le serveur WebSocket (server.js)
// ne fait que transmettre les messages. Le serveur est l'arbitre : il vérifie
// chaque coup avec chess.js et tient la pendule, les clients ne font qu'afficher.

const crypto = require('node:crypto');
const { Chess } = require('chess.js');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0/O ni 1/I
const CODE_LENGTH = 6;
const RECONNECT_GRACE_MS = 60_000;      // temps pour revenir après une coupure
const WAITING_ROOM_TTL_MS = 30 * 60_000; // partie créée mais personne n'a rejoint
const FINISHED_ROOM_TTL_MS = 5 * 60_000; // on garde une partie finie pour un retour éventuel
const MAX_ROOMS = 5000;

const TIME_CONTROLS = new Set(['60+0', '180+2', '300+3', '600+0', '900+10', '1800+0', '0+0']);

// Discussion pendant la partie
const CHAT_MAX_LENGTH = 200;
const CHAT_HISTORY = 50;            // messages gardés pour un joueur qui se reconnecte
const CHAT_BURST = 3;               // messages d'affilée autorisés…
const CHAT_REFILL_MS = 2000;        // …puis un message toutes les 2 secondes
const REACTIONS = new Set(['salut', 'gg', 'bravo', 'wow', 'oups', 'merci']);

function other(color) {
  return color === 'w' ? 'b' : 'w';
}

function colorWord(color) {
  return color === 'w' ? 'Blancs' : 'Noirs';
}

// Pseudo affiché : texte simple, court, sans caractères de contrôle.
function cleanName(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const name = value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20);
  return name || fallback;
}

// Message de discussion : une seule ligne, sans caractères de contrôle, 200 caractères au plus.
function cleanChat(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_LENGTH);
}

function newPlayer(name, send) {
  return { name, token: crypto.randomBytes(16).toString('hex'), connected: true, send,
           room: null, color: null, chatBudget: CHAT_BURST, chatTime: 0 };
}

class Room {
  constructor(manager, code, base, inc) {
    this.manager = manager;
    this.code = code;
    this.base = base;   // secondes, 0 = sans limite
    this.inc = inc;
    this.chess = new Chess();
    this.moves = [];    // coups en notation UCI (e2e4, e7e8q…)
    this.players = { w: null, b: null };
    this.clocks = { w: base * 1000, b: base * 1000 };
    this.turnStart = 0;
    this.drawOffer = null;  // couleur qui propose la nulle
    this.result = null;     // '1-0', '0-1', '1/2-1/2'
    this.reason = null;
    this.chat = [];         // { from, name, text }
    this.rematchOffer = null;  // couleur qui propose une revanche
    this.createdAt = manager.now();
    this.timers = { flag: null, expire: null, grace: { w: null, b: null } };
    this.scheduleExpire(WAITING_ROOM_TTL_MS);
  }

  get started() {
    return Boolean(this.players.w && this.players.b);
  }

  get finished() {
    return this.result !== null;
  }

  get hasClock() {
    return this.base > 0;
  }

  // La pendule démarre après le premier coup, comme dans l'application.
  get clockRunning() {
    return this.hasClock && this.started && !this.finished && this.moves.length > 0;
  }

  turn() {
    return this.chess.turn();
  }

  clockSnapshot() {
    const clocks = { ...this.clocks };
    if (this.clockRunning) {
      const side = this.turn();
      clocks[side] = Math.max(0, clocks[side] - (this.manager.now() - this.turnStart));
    }
    return clocks;
  }

  colorOf(player) {
    if (this.players.w === player) return 'w';
    if (this.players.b === player) return 'b';
    return null;
  }

  stateFor(color) {
    const opponent = this.players[other(color)];
    return {
      t: 'start',
      code: this.code,
      color,
      token: this.players[color].token,
      white: this.players.w ? this.players.w.name : '',
      black: this.players.b ? this.players.b.name : '',
      base: this.base,
      inc: this.inc,
      moves: this.moves.slice(),
      clocks: this.clockSnapshot(),
      running: this.clockRunning ? this.turn() : null,
      opponentConnected: Boolean(opponent && opponent.connected),
      drawOffer: this.drawOffer,
      chat: this.chat.slice(-CHAT_HISTORY),
      result: this.result,
      reason: this.reason,
    };
  }

  send(color, message) {
    const player = this.players[color];
    if (player && player.connected && player.send) player.send(message);
  }

  broadcast(message) {
    this.send('w', message);
    this.send('b', message);
  }

  // ----- coups -----

  play(color, uci, ply) {
    if (this.finished) return { error: 'La partie est terminée.' };
    if (!this.started) return { error: "L'adversaire n'est pas encore arrivé." };
    if (color !== this.turn()) return { error: "Ce n'est pas votre tour." };
    if (ply !== this.moves.length) return { error: 'Coup désynchronisé.', resync: true };
    if (typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) {
      return { error: 'Coup illisible.' };
    }

    const now = this.manager.now();
    if (this.clockRunning) {
      const left = this.clocks[color] - (now - this.turnStart);
      if (left <= 0) {
        this.clocks[color] = 0;
        this.flag(color);
        return { error: 'Temps écoulé.' };
      }
      this.clocks[color] = left;
    }

    let move;
    try {
      move = this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch {
      move = null;
    }
    if (!move) return { error: 'Coup illégal.' };

    const played = move.from + move.to + (move.promotion || '');
    if (this.clockRunning) this.clocks[color] += this.inc * 1000;  // pas d'incrément au tout premier coup
    this.moves.push(played);
    this.turnStart = now;
    this.drawOffer = null;

    this.broadcast({ t: 'move', uci: played, ply: this.moves.length, clocks: this.clockSnapshot(),
                     running: this.clockRunning ? this.turn() : null });
    this.checkEnd();
    this.scheduleFlag();
    return { ok: true };
  }

  checkEnd() {
    const c = this.chess;
    if (c.isCheckmate()) {
      const winner = other(this.turn());
      this.end(winner === 'w' ? '1-0' : '0-1', `Échec et mat. Les ${colorWord(winner)} gagnent.`);
    } else if (c.isStalemate()) {
      this.end('1/2-1/2', 'Pat : match nul.');
    } else if (c.isInsufficientMaterial()) {
      this.end('1/2-1/2', 'Plus assez de pièces pour mater : match nul.');
    } else if (c.isThreefoldRepetition()) {
      this.end('1/2-1/2', 'Même position trois fois : match nul.');
    } else if (c.isDraw()) {
      this.end('1/2-1/2', '50 coups sans prise ni coup de pion : match nul.');
    }
  }

  // ----- pendule -----

  scheduleFlag() {
    clearTimeout(this.timers.flag);
    this.timers.flag = null;
    if (!this.clockRunning) return;
    const side = this.turn();
    const left = this.clockSnapshot()[side];
    this.timers.flag = this.manager.setTimer(() => {
      if (this.clockSnapshot()[side] <= 0 && this.turn() === side && !this.finished) {
        this.clocks[side] = 0;
        this.flag(side);
      } else {
        this.scheduleFlag();
      }
    }, left + 20);
  }

  flag(side) {
    const winner = other(side);
    this.end(winner === 'w' ? '1-0' : '0-1',
             `Temps écoulé pour les ${colorWord(side)}. Les ${colorWord(winner)} gagnent.`);
  }

  // ----- abandon, nulle -----

  resign(color) {
    if (this.finished || !this.started) return;
    const winner = other(color);
    this.end(winner === 'w' ? '1-0' : '0-1',
             `Les ${colorWord(color)} abandonnent. Les ${colorWord(winner)} gagnent.`);
  }

  offerDraw(color) {
    if (this.finished || !this.started) return;
    if (this.drawOffer === other(color)) {
      this.end('1/2-1/2', 'Nulle acceptée.');
      return;
    }
    if (this.drawOffer === color) return;
    this.drawOffer = color;
    this.send(other(color), { t: 'draw_offer' });
  }

  declineDraw(color) {
    if (this.drawOffer !== other(color)) return;
    this.drawOffer = null;
    this.send(other(color), { t: 'draw_declined' });
  }

  // ----- discussion et réactions -----

  // Limite par joueur : 3 messages d'affilée, puis un toutes les 2 secondes.
  takeChatBudget(player) {
    const now = this.manager.now();
    player.chatBudget = Math.min(CHAT_BURST, player.chatBudget + (now - player.chatTime) / CHAT_REFILL_MS);
    player.chatTime = now;
    if (player.chatBudget < 1) return false;
    player.chatBudget -= 1;
    return true;
  }

  say(color, value) {
    if (!this.started) return { error: "La discussion commence quand l'adversaire arrive." };
    const text = cleanChat(value);
    if (!text) return { error: 'Message vide.' };
    const player = this.players[color];
    if (!this.takeChatBudget(player)) return { error: 'Doucement : attendez un peu avant le prochain message.' };
    const entry = { from: color, name: player.name, text };
    this.chat.push(entry);
    if (this.chat.length > CHAT_HISTORY) this.chat.shift();
    this.broadcast({ t: 'chat', ...entry });
    return { ok: true };
  }

  react(color, key) {
    if (!this.started) return { error: "L'adversaire n'est pas encore arrivé." };
    if (!REACTIONS.has(key)) return { error: 'Réaction inconnue.' };
    if (!this.takeChatBudget(this.players[color])) return { error: 'Doucement : attendez un peu.' };
    this.broadcast({ t: 'react', from: color, key });
    return { ok: true };
  }

  // ----- revanche -----

  offerRematch(color) {
    // Revanche déjà lancée (les deux joueurs ont cliqué en même temps) : rien à faire.
    if (!this.finished && this.moves.length === 0) return { ok: true };
    if (!this.finished) return { error: "La partie n'est pas terminée." };
    const opponent = this.players[other(color)];
    if (!opponent || !opponent.connected) return { error: 'Votre adversaire a quitté la partie.' };
    if (this.rematchOffer === other(color)) return this.manager.rematch(this);
    if (this.rematchOffer === color) return { ok: true };
    this.rematchOffer = color;
    this.send(other(color), { t: 'rematch_offer' });
    return { ok: true };
  }

  declineRematch(color) {
    if (this.rematchOffer !== other(color)) return;
    this.rematchOffer = null;
    this.send(other(color), { t: 'rematch_declined' });
  }

  end(result, reason) {
    if (this.finished) return;
    if (this.hasClock && this.moves.length > 0) this.clocks = this.clockSnapshot();
    this.result = result;
    this.reason = reason;
    clearTimeout(this.timers.flag);
    this.timers.flag = null;
    this.broadcast({ t: 'end', result, reason, clocks: this.clocks });
    this.scheduleExpire(FINISHED_ROOM_TTL_MS);
  }

  // ----- connexion des joueurs -----

  disconnected(color) {
    const player = this.players[color];
    if (!player) return;
    player.connected = false;
    player.send = null;
    if (!this.started) {
      // Personne n'a rejoint : la partie disparaît si le créateur ne revient pas.
      this.timers.grace[color] = this.manager.setTimer(() => this.manager.remove(this.code), RECONNECT_GRACE_MS);
      return;
    }
    if (this.finished) {
      // Partie finie : une revanche proposée par l'autre joueur ne peut plus avoir lieu.
      if (this.rematchOffer === other(color)) {
        this.rematchOffer = null;
        this.send(other(color), { t: 'rematch_declined', left: true });
      }
      return;
    }
    this.send(other(color), { t: 'opponent', connected: false, graceSeconds: RECONNECT_GRACE_MS / 1000 });
    this.timers.grace[color] = this.manager.setTimer(() => {
      if (!this.players[color].connected && !this.finished) {
        const winner = other(color);
        this.end(winner === 'w' ? '1-0' : '0-1',
                 `Les ${colorWord(color)} ont quitté la partie. Les ${colorWord(winner)} gagnent.`);
      }
    }, RECONNECT_GRACE_MS);
  }

  reconnected(color, send) {
    const player = this.players[color];
    clearTimeout(this.timers.grace[color]);
    this.timers.grace[color] = null;
    player.connected = true;
    player.send = send;
    if (!this.started) {
      send({ t: 'created', code: this.code, color, token: player.token, base: this.base, inc: this.inc });
      return;
    }
    send(this.stateFor(color));
    if (this.started && !this.finished) this.send(other(color), { t: 'opponent', connected: true });
  }

  scheduleExpire(ms) {
    clearTimeout(this.timers.expire);
    this.timers.expire = this.manager.setTimer(() => this.manager.remove(this.code), ms);
  }

  dispose() {
    clearTimeout(this.timers.flag);
    clearTimeout(this.timers.expire);
    clearTimeout(this.timers.grace.w);
    clearTimeout(this.timers.grace.b);
  }
}

class RoomManager {
  constructor(options = {}) {
    this.now = options.now || (() => Date.now());
    this.setTimer = options.setTimer || ((fn, ms) => {
      const t = setTimeout(fn, ms);
      if (t.unref) t.unref();
      return t;
    });
    this.rooms = new Map();
  }

  newCode() {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Impossible de créer un code de partie');
  }

  // Un joueur : { name, token, connected, send }
  create({ name, color, base, inc }, send) {
    if (this.rooms.size >= MAX_ROOMS) return { error: 'Le serveur est plein, réessayez plus tard.' };
    const base_ = Number(base), inc_ = Number(inc);
    if (!TIME_CONTROLS.has(`${base_}+${inc_}`)) return { error: 'Cadence non autorisée.' };
    let side = color === 'w' || color === 'b' ? color : (crypto.randomInt(2) === 0 ? 'w' : 'b');

    const code = this.newCode();
    const room = new Room(this, code, base_, inc_);
    const player = newPlayer(cleanName(name, 'Joueur 1'), send);
    room.players[side] = player;
    player.room = room;
    player.color = side;
    this.rooms.set(code, room);
    send({ t: 'created', code, color: side, token: player.token, base: base_, inc: inc_ });
    return { room, player, color: side };
  }

  join({ code, name }, send) {
    const room = this.rooms.get(String(code || '').toUpperCase().trim());
    if (!room) return { error: "Aucune partie avec ce code. Vérifiez qu'il est bien écrit." };
    if (room.started) return { error: 'Cette partie a déjà deux joueurs.' };
    const side = room.players.w ? 'b' : 'w';
    const player = newPlayer(cleanName(name, 'Joueur 2'), send);
    room.players[side] = player;
    player.room = room;
    player.color = side;
    clearTimeout(room.timers.expire);
    room.timers.expire = null;
    room.send('w', room.stateFor('w'));
    room.send('b', room.stateFor('b'));
    return { room, player, color: side };
  }

  rejoin({ code, token }, send) {
    const room = this.rooms.get(String(code || '').toUpperCase().trim());
    if (!room || typeof token !== 'string') return { error: 'Cette partie est introuvable.' };
    for (const color of ['w', 'b']) {
      const player = room.players[color];
      if (player && player.token.length === token.length &&
          crypto.timingSafeEqual(Buffer.from(player.token), Buffer.from(token))) {
        room.reconnected(color, send);
        return { room, player, color };
      }
    }
    return { error: 'Cette partie est introuvable.' };
  }

  // Revanche acceptée : nouvelle partie, mêmes joueurs, couleurs inversées.
  rematch(old) {
    if (this.rooms.size >= MAX_ROOMS) return { error: 'Le serveur est plein, réessayez plus tard.' };
    const room = new Room(this, this.newCode(), old.base, old.inc);
    clearTimeout(room.timers.expire);
    room.timers.expire = null;
    room.players.w = old.players.b;
    room.players.b = old.players.w;
    room.chat = old.chat.slice();   // la discussion continue
    for (const color of ['w', 'b']) {
      const player = room.players[color];
      player.room = room;
      player.color = color;
      player.token = crypto.randomBytes(16).toString('hex');
    }
    this.rooms.set(room.code, room);
    this.remove(old.code);
    room.send('w', room.stateFor('w'));
    room.send('b', room.stateFor('b'));
    return { ok: true, room };
  }

  remove(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    room.dispose();
    this.rooms.delete(code);
  }
}

module.exports = { RoomManager, Room, cleanName, cleanChat, TIME_CONTROLS, RECONNECT_GRACE_MS, REACTIONS };
