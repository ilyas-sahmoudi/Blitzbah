// Une partie en ligne : deux joueurs, des spectateurs éventuels, l'horloge et le chat.
// Le serveur vérifie chaque coup avec le moteur : personne ne peut tricher sur les règles.
import { engine, type GameState } from './engine';
import { rewardOnline, type Env } from './index';
import { kGames, newElo, scoreOf } from '../../shared/elo';
import { cleanChat } from './filter';
import { addClanPoints } from './social';

type Color = 'w' | 'b';
export interface Player { id: string; name: string; elo: number; avatar: string; frame: string }
interface Config { base: number; inc: number; rated: boolean; white?: Player; black?: Player }

const RECONNECT_GRACE = 60_000;     // temps laissé pour revenir après une coupure
const ABANDON_FIRST_MOVE = 45_000;  // partie annulée si personne ne joue le premier coup
const REACTIONS = ['👍', '👏', '😮', '😂', '😅', '🔥', '🤝', '♟️'];
const QUICK = ['Bonne partie !', 'Bien joué !', 'Oups…', 'Merci !', 'Revanche ?'];

export interface RoomStatus {
  phase: 'waiting' | 'playing' | 'over';
  moves: string[];
  clocks: Record<Color, number>;
  turn: Color;
  result?: { result: string; reason: string; winner: Color | null; delta?: Record<Color, number> };
}

export class GameRoom implements DurableObject {
  private cfg: Config | null = null;
  private code = '';
  private moves: string[] = [];
  private clocks: Record<Color, number> = { w: 0, b: 0 };
  private turnStart = 0;
  private startedAt = 0;
  private phase: RoomStatus['phase'] = 'waiting';
  private result: RoomStatus['result'];
  private sockets = new Map<WebSocket, string>();         // socket → id du joueur
  private gone: Partial<Record<Color, number>> = {};      // couleur → heure de la coupure
  private drawOffer: Color | null = null;
  private takeback: Color | null = null;                   // qui demande à reprendre son coup
  private score: Record<string, number> = {};             // points de chacun dans leurs face-à-face
  private rematch = new Set<Color>();
  private chat: { from: Color; text: string; at: number }[] = [];
  private lastChat = new Map<string, number>();
  private loaded = false;

  constructor(private state: DurableObjectState, private env: Env) {}

  private async load() {
    if (this.loaded) return;
    const saved = await this.state.storage.get<Record<string, unknown>>('room');
    if (saved) Object.assign(this, saved);
    this.loaded = true;
  }
  private save() {
    return this.state.storage.put('room', {
      cfg: this.cfg, code: this.code, moves: this.moves, clocks: this.clocks, turnStart: this.turnStart,
      startedAt: this.startedAt, phase: this.phase, result: this.result, chat: this.chat.slice(-50), score: this.score,
    });
  }

  private colorOf(id: string): Color | null {
    if (this.cfg?.white?.id === id) return 'w';
    if (this.cfg?.black?.id === id) return 'b';
    return null;
  }
  private turn(): Color { return this.moves.length % 2 === 0 ? 'w' : 'b'; }
  private liveClocks() {
    const c = { ...this.clocks };
    if (this.phase === 'playing' && this.moves.length >= 2 && this.cfg!.base > 0) c[this.turn()] -= Date.now() - this.turnStart;
    return c;
  }

  private send(ws: WebSocket, msg: unknown) { try { ws.send(JSON.stringify(msg)); } catch { /* socket fermée */ } }
  private broadcast(msg: unknown) { for (const ws of this.sockets.keys()) this.send(ws, msg); }
  private snapshot(forId: string) {
    return {
      t: 'state', code: this.code, phase: this.phase, rated: this.cfg?.rated ?? false,
      base: this.cfg?.base ?? 0, inc: this.cfg?.inc ?? 0,
      white: this.cfg?.white ?? null, black: this.cfg?.black ?? null, you: this.colorOf(forId),
      moves: this.moves, clocks: this.liveClocks(), result: this.result ?? null,
      drawOffer: this.drawOffer, takeback: this.takeback, score: this.points(), chat: this.chat.slice(-30),
      away: Object.keys(this.gone),
    };
  }
  private points(): Record<Color, number> {
    return { w: this.score[this.cfg?.white?.id ?? ''] ?? 0, b: this.score[this.cfg?.black?.id ?? ''] ?? 0 };
  }
  // Score entre les deux joueurs, d'après leurs parties enregistrées.
  private async loadScore() {
    const { white, black } = this.cfg!;
    if (!white || !black) return;
    const { results } = await this.env.DB.prepare(
      'SELECT white_id, result, COUNT(*) AS n FROM games WHERE (white_id = ?1 AND black_id = ?2) OR (white_id = ?2 AND black_id = ?1) GROUP BY white_id, result',
    ).bind(white.id, black.id).all<{ white_id: string; result: string; n: number }>();
    const s: Record<string, number> = { [white.id]: 0, [black.id]: 0 };
    for (const r of results) {
      const other = r.white_id === white.id ? black.id : white.id;
      if (r.result === '1-0') s[r.white_id] += r.n;
      else if (r.result === '0-1') s[other] += r.n;
      else { s[r.white_id] += r.n / 2; s[other] += r.n / 2; }
    }
    this.score = s;
  }
  private broadcastState() { for (const [ws, id] of this.sockets) this.send(ws, this.snapshot(id)); }

  async fetch(req: Request): Promise<Response> {
    await this.load();
    const url = new URL(req.url);

    // Partie rapide : le salon prépare la partie avec ses deux joueurs.
    if (url.pathname.endsWith('/init') && req.method === 'POST') {
      const body = await req.json<Config & { code: string }>();
      if (this.cfg) return new Response('déjà créée', { status: 409 });
      this.cfg = { base: body.base, inc: body.inc, rated: body.rated, white: body.white, black: body.black };
      this.code = body.code;
      await this.save();
      await this.state.storage.setAlarm(Date.now() + ABANDON_FIRST_MOVE * 2);
      return new Response('ok');
    }

    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket attendu', { status: 426 });
    const me: Player = JSON.parse(req.headers.get('X-Player')!);
    const create = url.searchParams.get('create') === '1';
    this.code = this.code || url.searchParams.get('code') || '';

    if (!this.cfg) {
      if (!create) return Response.json({ error: 'Partie introuvable. Vérifie le code.' }, { status: 404 });
      const base = Math.min(Math.max(Number(url.searchParams.get('base')) || 0, 0), 3600);
      const inc = Math.min(Math.max(Number(url.searchParams.get('inc')) || 0, 0), 60);
      this.cfg = { base, inc, rated: false, white: undefined, black: undefined };
      // l'hôte prend une couleur au hasard
      if (Math.random() < 0.5) this.cfg.white = me; else this.cfg.black = me;
      await this.save();
      await this.state.storage.setAlarm(Date.now() + 30 * 60_000);   // code valable 30 minutes
    } else if (!this.colorOf(me.id)) {
      if (this.phase !== 'waiting' || (this.cfg.white && this.cfg.black)) {
        // places prises : on regarde en spectateur
      } else if (!this.cfg.white) this.cfg.white = me;
      else this.cfg.black = me;
    }
    // profil à jour (avatar, cadre)
    const color = this.colorOf(me.id);
    if (color === 'w') this.cfg.white = me;
    if (color === 'b') this.cfg.black = me;

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.sockets.set(server, me.id);
    server.addEventListener('message', (e) => this.onMessage(server, me.id, e.data as string).catch(() => {}));
    const close = () => this.onClose(server, me.id).catch(() => {});
    server.addEventListener('close', close);
    server.addEventListener('error', close);

    if (color && this.gone[color]) { delete this.gone[color]; this.broadcast({ t: 'back', color }); }
    if (this.phase === 'waiting' && this.cfg.white && this.cfg.black) await this.start();
    else { await this.save(); this.broadcastState(); }
    return new Response(null, { status: 101, webSocket: client });
  }

  private async start() {
    this.phase = 'playing';
    this.moves = [];
    this.clocks = { w: this.cfg!.base * 1000, b: this.cfg!.base * 1000 };
    this.turnStart = Date.now();
    this.startedAt = Date.now();
    this.result = undefined;
    this.drawOffer = null;
    this.takeback = null;
    this.rematch.clear();
    await this.loadScore();
    await this.save();
    await this.state.storage.setAlarm(Date.now() + ABANDON_FIRST_MOVE);
    this.broadcastState();
  }

  private async onMessage(ws: WebSocket, id: string, raw: string) {
    let msg: { t: string; [k: string]: unknown };
    try { msg = JSON.parse(raw); } catch { return; }
    const color = this.colorOf(id);

    if (msg.t === 'ping') return this.send(ws, { t: 'pong' });
    if (!color) return;   // les spectateurs ne font que regarder

    switch (msg.t) {
      case 'move': return this.move(ws, color, String(msg.move ?? ''));
      case 'resign':
        if (this.phase === 'playing') await this.finish(color === 'w' ? 'b' : 'w', 'abandon');
        return;
      case 'draw-offer':
        if (this.phase !== 'playing' || this.drawOffer === color) return;
        if (this.drawOffer && this.drawOffer !== color) return this.finish(null, 'nulle acceptée');
        this.drawOffer = color;
        this.broadcast({ t: 'draw-offer', from: color });
        return;
      case 'draw-decline':
        if (this.drawOffer && this.drawOffer !== color) { this.drawOffer = null; this.broadcast({ t: 'draw-declined' }); }
        return;
      case 'takeback': {
        // reprendre un coup : seulement si l'adversaire accepte
        if (this.phase !== 'playing') return;
        if (this.takeback && this.takeback !== color) return this.undo(this.takeback);
        if (this.takeback === color || this.moves.length < (color === 'w' ? 1 : 2)) return;
        this.takeback = color;
        this.broadcast({ t: 'takeback', from: color });
        return;
      }
      case 'takeback-decline':
        if (this.takeback) { const from = this.takeback; this.takeback = null; this.broadcast({ t: 'takeback-declined', from, by: color }); }
        return;
      case 'chat': {
        const now = Date.now();
        if (now - (this.lastChat.get(id) ?? 0) < 800) return;      // pas plus d'un message par seconde
        this.lastChat.set(id, now);
        const { text } = cleanChat(msg.text, 140);
        if (!text) return;
        const line = { from: color, text, at: Date.now() };
        this.chat.push(line);
        this.broadcast({ t: 'chat', ...line });
        return;
      }
      case 'react': {
        const emoji = String(msg.emoji ?? '');
        if (REACTIONS.includes(emoji)) this.broadcast({ t: 'react', from: color, emoji });
        return;
      }
      case 'quick': {
        const text = QUICK[Number(msg.i)];
        if (text) { const line = { from: color, text, at: Date.now() }; this.chat.push(line); this.broadcast({ t: 'chat', ...line }); }
        return;
      }
      case 'rematch': {
        if (this.phase !== 'over') return;
        this.rematch.add(color);
        if (this.rematch.size < 2) { this.broadcast({ t: 'rematch-offer', from: color }); return; }
        // couleurs inversées pour la revanche
        const { white, black } = this.cfg!;
        this.cfg!.white = black; this.cfg!.black = white;
        this.chat.push({ from: color, text: '— Revanche —', at: Date.now() });
        return this.start();
      }
    }
  }

  // On enlève le dernier coup du demandeur, et la réponse de l'adversaire s'il a déjà joué.
  private async undo(asker: Color) {
    const now = Date.now();
    if (this.cfg!.base > 0 && this.moves.length >= 2) {
      const turn = this.turn();
      this.clocks[turn] -= now - this.turnStart;
      if (this.clocks[turn] <= 0) { this.clocks[turn] = 0; return this.finish(turn === 'w' ? 'b' : 'w', 'temps écoulé'); }
    }
    this.moves = this.moves.slice(0, this.turn() === asker ? -2 : -1);
    this.turnStart = now;
    this.takeback = null;
    this.drawOffer = null;
    await this.save();
    await this.scheduleAlarm();
    this.broadcastState();
  }

  private async move(ws: WebSocket, color: Color, uci: string) {
    if (this.phase !== 'playing') return;
    if (this.turn() !== color) return this.send(ws, { t: 'error', error: 'Ce n\u2019est pas ton tour.' });
    const now = Date.now();
    const timed = this.cfg!.base > 0 && this.moves.length >= 2;   // l'horloge part après le premier coup de chaque camp
    if (timed) {
      this.clocks[color] -= now - this.turnStart;
      if (this.clocks[color] <= 0) { this.clocks[color] = 0; return this.finish(color === 'w' ? 'b' : 'w', 'temps écoulé'); }
    }
    const rules = await engine();
    const before = rules(this.moves);
    if (!before.legal.includes(uci)) return this.send(ws, { t: 'error', error: 'Coup illégal.', moves: this.moves });
    this.moves.push(uci);
    if (timed) this.clocks[color] += this.cfg!.inc * 1000;
    this.turnStart = now;
    this.takeback = null;                                                    // un nouveau coup annule la demande
    if (this.drawOffer && this.drawOffer !== color) this.drawOffer = null;   // jouer un coup refuse la nulle

    const after: GameState = rules(this.moves);
    this.broadcast({ t: 'move', move: uci, san: after.san[after.san.length - 1], clocks: this.clocks, ply: this.moves.length });
    if (after.status === 'checkmate') return this.finish(color, 'échec et mat');
    if (after.status !== 'ongoing') {
      const reasons: Record<string, string> = { stalemate: 'pat', fifty: 'règle des 50 coups', repetition: 'triple répétition', material: 'matériel insuffisant' };
      return this.finish(null, reasons[after.status] ?? 'nulle');
    }
    await this.save();
    await this.scheduleAlarm();
  }

  private async scheduleAlarm() {
    if (this.phase !== 'playing') return;
    const times: number[] = [];
    if (this.moves.length < 2) times.push(this.turnStart + ABANDON_FIRST_MOVE);
    else if (this.cfg!.base > 0) times.push(this.turnStart + this.clocks[this.turn()]);
    for (const t of Object.values(this.gone)) times.push(t! + RECONNECT_GRACE);
    if (times.length) await this.state.storage.setAlarm(Math.min(...times) + 50);
  }

  async alarm() {
    await this.load();
    const now = Date.now();
    if (this.phase === 'waiting') {
      // code jamais utilisé : on libère la place
      if (!this.sockets.size) { await this.state.storage.deleteAll(); this.cfg = null; }
      return;
    }
    if (this.phase !== 'playing') return;
    const turn = this.turn();
    if (this.moves.length < 2 && now >= this.turnStart + ABANDON_FIRST_MOVE)
      return this.finish(null, 'partie annulée : aucun coup joué', true);
    if (this.moves.length >= 2 && this.cfg!.base > 0 && now >= this.turnStart + this.clocks[turn]) {
      this.clocks[turn] = 0;
      return this.finish(turn === 'w' ? 'b' : 'w', 'temps écoulé');
    }
    for (const [c, t] of Object.entries(this.gone) as [Color, number][]) {
      if (now >= t + RECONNECT_GRACE) return this.finish(c === 'w' ? 'b' : 'w', 'adversaire parti');
    }
    await this.scheduleAlarm();
  }

  private async onClose(ws: WebSocket, id: string) {
    this.sockets.delete(ws);
    const color = this.colorOf(id);
    if (!color || [...this.sockets.values()].includes(id)) return;
    if (this.phase === 'playing') {
      this.gone[color] = Date.now();
      this.broadcast({ t: 'away', color, seconds: RECONNECT_GRACE / 1000 });
      await this.scheduleAlarm();
    }
  }

  private async finish(winner: Color | null, reason: string, aborted = false) {
    if (this.phase !== 'playing') return;
    this.phase = 'over';
    this.gone = {};
    this.drawOffer = null;
    this.takeback = null;
    const result = winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2';
    let delta: Record<Color, number> = { w: 0, b: 0 };
    const { white, black, rated, base, inc } = this.cfg!;
    if (!aborted && white && black) {
      if (rated) delta = await this.updateElo(white, black, winner);
      else await this.countGame(white, black, winner);
      await this.env.DB.prepare(
        'INSERT INTO games (id, white_id, black_id, result, reason, moves, rated, base, inc, white_delta, black_delta, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(crypto.randomUUID(), white.id, black.id, result, reason, this.moves.join(' '), rated ? 1 : 0, base, inc,
        delta.w, delta.b, this.startedAt, Date.now()).run();
    }
    if (!aborted && white && black) {
      const plies = Math.ceil(this.moves.length / 2);
      await rewardOnline(this.env, white.id, rated, winner === null ? null : winner === 'w', plies);
      await rewardOnline(this.env, black.id, rated, winner === null ? null : winner === 'b', plies);
      // points de clan : partie classée seulement (victoire 3, nulle 1)
      if (rated) {
        await addClanPoints(this.env, white.id, winner === 'w' ? 3 : winner === null ? 1 : 0);
        await addClanPoints(this.env, black.id, winner === 'b' ? 3 : winner === null ? 1 : 0);
      }
    }
    this.result = { result, reason, winner, delta };
    if (!aborted) await this.loadScore();
    await this.save();
    this.broadcast({ t: 'over', result: this.result, clocks: this.clocks, aborted, score: this.points() });
  }

  private async countGame(white: Player, black: Player, winner: Color | null) {
    const col = (c: Color) => (winner === null ? 'draws' : winner === c ? 'wins' : 'losses');
    await this.env.DB.batch([
      this.env.DB.prepare(`UPDATE users SET games = games + 1, ${col('w')} = ${col('w')} + 1 WHERE id = ?`).bind(white.id),
      this.env.DB.prepare(`UPDATE users SET games = games + 1, ${col('b')} = ${col('b')} + 1 WHERE id = ?`).bind(black.id),
    ]);
  }

  // Calcul dans shared/elo.ts, le même que contre l'IA
  private async updateElo(white: Player, black: Player, winner: Color | null) {
    const rows = await this.env.DB.prepare('SELECT id, elo, rated_games, placement_elo FROM users WHERE id IN (?, ?)')
      .bind(white.id, black.id).all<{ id: string; elo: number; rated_games: number; placement_elo: number | null }>();
    const w = rows.results.find((r) => r.id === white.id)!;
    const b = rows.results.find((r) => r.id === black.id)!;
    const eloW = newElo(w.elo, kGames(w.rated_games, w.placement_elo !== null), b.elo, scoreOf(winner === null ? null : winner === 'w'));
    const eloB = newElo(b.elo, kGames(b.rated_games, b.placement_elo !== null), w.elo, scoreOf(winner === null ? null : winner === 'b'));
    const col = (c: Color) => (winner === null ? 'draws' : winner === c ? 'wins' : 'losses');
    await this.env.DB.batch([
      this.env.DB.prepare(`UPDATE users SET elo = ?, rated_games = rated_games + 1, games = games + 1, ${col('w')} = ${col('w')} + 1 WHERE id = ?`).bind(eloW, w.id),
      this.env.DB.prepare(`UPDATE users SET elo = ?, rated_games = rated_games + 1, games = games + 1, ${col('b')} = ${col('b')} + 1 WHERE id = ?`).bind(eloB, b.id),
    ]);
    return { w: eloW - w.elo, b: eloB - b.elo };
  }
}
