'use strict';
// Serveur des parties en ligne avec Node.js : WebSocket (JSON) + une page /health.
//
//   PORT=8080 node server.js        (HOST=127.0.0.1 pour n'écouter qu'en local)
//
// Messages du client : create, join, rejoin, move, resign, draw, draw_decline, ping.
// Messages du serveur : created, start, move, end, opponent, draw_offer, draw_declined, error, pong.
// La même logique tourne sur Cloudflare (worker.js).

const http = require('node:http');
const { WebSocketServer } = require('ws');
const { RoomManager } = require('./rooms');
const { createConnection, MAX_MESSAGE_BYTES } = require('./connection');

const PORT = process.env.PORT !== undefined ? Number(process.env.PORT) : 8080;
const HOST = process.env.HOST || undefined;   // ex. 127.0.0.1 pour un test local
const HEARTBEAT_MS = 30_000;

const manager = new RoomManager();

const server = http.createServer((req, res) => {
  if (req.url === '/health' || req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: manager.rooms.size }));
    return;
  }
  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server, maxPayload: MAX_MESSAGE_BYTES });

wss.on('connection', (socket) => {
  socket.isAlive = true;
  socket.on('pong', () => { socket.isAlive = true; });
  const connection = createConnection(manager, (text) => {
    if (socket.readyState === socket.OPEN) socket.send(text);
  });
  socket.on('message', (data, isBinary) => connection.onMessage(isBinary ? null : data.toString('utf8'), isBinary));
  socket.on('close', () => connection.onClose());
  socket.on('error', () => {});
});

// Coupe les connexions mortes (Wi-Fi perdu sans fermeture propre).
const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (!socket.isAlive) { socket.terminate(); continue; }
    socket.isAlive = false;
    socket.ping();
  }
}, HEARTBEAT_MS);
wss.on('close', () => clearInterval(heartbeat));

server.listen(PORT, HOST, () => {
  console.log(`Serveur d'échecs en ligne sur le port ${server.address().port}`);
});

module.exports = { server, wss, manager };
