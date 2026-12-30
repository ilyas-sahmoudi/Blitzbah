// Le salon : qui est en ligne, la file de « partie rapide » et les invitations entre amis.
import type { Env } from './index';
import type { Player } from './room';

interface Waiting { player: Player; base: number; inc: number; since: number; ws: WebSocket }

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');

export class Lobby implements DurableObject {
  private online = new Map<string, Set<WebSocket>>();     // joueur → ses onglets ouverts
  private since = new Map<string, number>();              // joueur → connecté depuis (page Admin)
  private players = new Map<string, Player>();
  private queue: Waiting[] = [];

  constructor(private state: DurableObjectState, private env: Env) {}

  private send(ws: WebSocket, msg: unknown) { try { ws.send(JSON.stringify(msg)); } catch { /* fermée */ } }
  private sendTo(id: string, msg: unknown) { for (const ws of this.online.get(id) ?? []) this.send(ws, msg); }

  private async friendsOf(id: string) {
    const rows = await this.env.DB.prepare("SELECT friend_id FROM friends WHERE user_id = ? AND status = 'accepted'")
      .bind(id).all<{ friend_id: string }>();
    return rows.results.map((r) => r.friend_id);
  }

  private async presence(id: string, isOnline: boolean) {
    for (const f of await this.friendsOf(id)) this.sendTo(f, { t: 'presence', id, online: isOnline });
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    // Petite question du serveur : ces joueurs sont-ils connectés ?
    if (url.pathname.endsWith('/online')) {
      const ids: string[] = await req.json();
      return Response.json(ids.filter((id) => this.online.has(id)));
    }
    // Une demande d'ami vient d'arriver : on prévient tout de suite.
    // Page Admin : tous les joueurs connectés, et depuis quand
    if (url.pathname.endsWith('/online-all')) {
      return Response.json([...this.online.keys()].map((id) => ({ id, since: this.since.get(id) ?? Date.now() })));
    }
    if (url.pathname.endsWith('/notify-many')) {
      const { to, msg } = await req.json<{ to: string[]; msg: unknown }>();
      for (const id of to) this.sendTo(id, msg);
      return new Response('ok');
    }
    if (url.pathname.endsWith('/notify')) {
      const { to, msg } = await req.json<{ to: string; msg: unknown }>();
      this.sendTo(to, msg);
      return new Response('ok');
    }

    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket attendu', { status: 426 });
    const me: Player = JSON.parse(req.headers.get('X-Player')!);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    const first = !this.online.has(me.id);
    if (first) { this.online.set(me.id, new Set()); this.since.set(me.id, Date.now()); }
    this.online.get(me.id)!.add(server);
    this.players.set(me.id, me);

    const friends = await this.friendsOf(me.id);
    this.send(server, { t: 'hello', online: friends.filter((f) => this.online.has(f)) });
    if (first) await this.presence(me.id, true);

    server.addEventListener('message', (e) => this.onMessage(server, me, e.data as string).catch(() => {}));
    const close = async () => {
      this.queue = this.queue.filter((w) => w.ws !== server);
      const tabs = this.online.get(me.id);
      tabs?.delete(server);
      if (tabs && tabs.size === 0) {
        this.online.delete(me.id);
        this.since.delete(me.id);
        await this.presence(me.id, false);
      }
    };
    server.addEventListener('close', () => { close().catch(() => {}); });
    server.addEventListener('error', () => { close().catch(() => {}); });
    return new Response(null, { status: 101, webSocket: client });
  }

  private async onMessage(ws: WebSocket, me: Player, raw: string) {
    let msg: { t: string; [k: string]: unknown };
    try { msg = JSON.parse(raw); } catch { return; }
    // la note Elo a pu changer depuis la connexion
    const fresh = await this.env.DB.prepare('SELECT elo FROM users WHERE id = ?').bind(me.id).first<{ elo: number }>();
    if (fresh) me.elo = fresh.elo;

    switch (msg.t) {
      case 'ping': return this.send(ws, { t: 'pong' });

      case 'queue': {
        const base = Number(msg.base), inc = Number(msg.inc);
        if (![60, 180, 300, 600, 900].includes(base) || ![0, 1, 2, 3, 5, 10].includes(inc)) return;
        this.queue = this.queue.filter((w) => w.player.id !== me.id);
        this.queue.push({ player: me, base, inc, since: Date.now(), ws });
        this.send(ws, { t: 'queued', base, inc });
        await this.pair();
        // on réessaie régulièrement : l'écart d'Elo accepté grandit avec l'attente
        await this.state.storage.setAlarm(Date.now() + 3000);
        return;
      }
      case 'unqueue':
        this.queue = this.queue.filter((w) => w.player.id !== me.id);
        return this.send(ws, { t: 'unqueued' });

      case 'invite': {
        const to = String(msg.to ?? '');
        const friends = await this.friendsOf(me.id);
        if (!friends.includes(to)) return this.send(ws, { t: 'error', error: 'Tu peux défier seulement tes amis.' });
        if (!this.online.has(to)) return this.send(ws, { t: 'error', error: 'Ton ami n\u2019est pas en ligne.' });
        const code = String(msg.code ?? '');
        if (!/^[A-Z0-9]{6}$/.test(code)) return;
        this.sendTo(to, { t: 'invited', from: { id: me.id, name: me.name, elo: me.elo, avatar: me.avatar, frame: me.frame },
          code, base: Number(msg.base), inc: Number(msg.inc) });
        return this.send(ws, { t: 'invite-sent', to });
      }
      case 'invite-decline': {
        const to = String(msg.to ?? '');
        this.sendTo(to, { t: 'invite-declined', by: me.name });
        return;
      }
    }
  }

  async alarm() {
    await this.pair();
    if (this.queue.length) await this.state.storage.setAlarm(Date.now() + 3000);
  }

  private async pair() {
    const now = Date.now();
    const used = new Set<Waiting>();
    for (const a of this.queue) {
      if (used.has(a)) continue;
      const range = (w: Waiting) => 100 + Math.floor((now - w.since) / 5000) * 50;   // +50 Elo toutes les 5 s
      const b = this.queue
        .filter((w) => w !== a && !used.has(w) && w.base === a.base && w.inc === a.inc && w.player.id !== a.player.id)
        .filter((w) => Math.abs(w.player.elo - a.player.elo) <= Math.max(range(a), range(w)))
        .sort((x, y) => Math.abs(x.player.elo - a.player.elo) - Math.abs(y.player.elo - a.player.elo))[0];
      if (!b) continue;
      used.add(a); used.add(b);
      const code = newCode();
      const [white, black] = Math.random() < 0.5 ? [a, b] : [b, a];
      const room = this.env.ROOM.get(this.env.ROOM.idFromName(code));
      await room.fetch('https://room/init', {
        method: 'POST',
        body: JSON.stringify({ code, base: a.base, inc: a.inc, rated: true, white: white.player, black: black.player }),
      });
      this.send(white.ws, { t: 'match', code, color: 'w', opponent: black.player });
      this.send(black.ws, { t: 'match', code, color: 'b', opponent: white.player });
    }
    this.queue = this.queue.filter((w) => !used.has(w));
  }
}
