// Serveur des parties en ligne sur Cloudflare Workers (offre gratuite).
// Un seul Durable Object « lobby » garde toutes les parties en mémoire : la même
// logique que server.js (rooms.js + connection.js), seul le transport change.

import { DurableObject } from 'cloudflare:workers';
import { RoomManager } from './rooms.js';
import { createConnection } from './connection.js';

export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.manager = new RoomManager();
  }

  async fetch(request) {
    if (new URL(request.url).pathname === '/health') {
      return Response.json({ ok: true, rooms: this.manager.rooms.size });
    }
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const connection = createConnection(this.manager, (text) => {
      try { server.send(text); } catch { /* connexion déjà fermée */ }
    });
    server.addEventListener('message', (event) => {
      const binary = typeof event.data !== 'string';
      connection.onMessage(binary ? null : event.data, binary);
    });
    const closed = () => connection.onClose();
    server.addEventListener('close', closed);
    server.addEventListener('error', closed);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const lobby = env.LOBBY.get(env.LOBBY.idFromName('lobby'));
    if (request.headers.get('Upgrade') === 'websocket') return lobby.fetch(request);
    if (url.pathname === '/health') return lobby.fetch(request);
    if (url.pathname === '/') {
      return new Response("Serveur des parties en ligne de ChessGame — github.com/ilyas-sahmoudi/ChessGame\n",
                          { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    return new Response('Not found', { status: 404 });
  },
};
