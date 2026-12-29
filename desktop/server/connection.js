'use strict';
// Gestion d'une connexion de joueur, indépendante du transport :
// server.js (Node + ws) et worker.js (Cloudflare) l'utilisent tous les deux.

const MAX_MESSAGE_BYTES = 2048;
const MESSAGES_PER_SECOND = 10;     // limite par connexion

// sendText(texte) envoie au client. Renvoie { onMessage(texte, binaire), onClose() }.
function createConnection(manager, sendText, now = () => Date.now()) {
  // Joueur une fois dans une partie. player.room et player.color suivent la partie en cours
  // (ils changent lors d'une revanche).
  let player = null;
  let budget = MESSAGES_PER_SECOND;
  let budgetTime = now();

  const send = (message) => sendText(JSON.stringify(message));
  const fail = (message, extra = {}) => send({ t: 'error', message, ...extra });

  function onMessage(text, isBinary = false) {
    // Limite de débit simple : 10 messages par seconde.
    const t = now();
    budget = Math.min(MESSAGES_PER_SECOND, budget + ((t - budgetTime) / 1000) * MESSAGES_PER_SECOND);
    budgetTime = t;
    if (budget < 1) { fail('Trop de messages.'); return; }
    budget -= 1;

    if (isBinary || typeof text !== 'string') { fail('Format invalide.'); return; }
    if (text.length > MAX_MESSAGE_BYTES) { fail('Message trop long.'); return; }
    let msg;
    try { msg = JSON.parse(text); } catch { fail('Message illisible.'); return; }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') { fail('Message illisible.'); return; }

    if (msg.t === 'ping') { send({ t: 'pong' }); return; }

    if (msg.t === 'create' || msg.t === 'join' || msg.t === 'rejoin') {
      // rejoin sert aussi à se resynchroniser pendant une partie.
      if (msg.t !== 'rejoin' && player && player.room && !player.room.finished) {
        fail('Vous êtes déjà dans une partie.');
        return;
      }
      const result = manager[msg.t](msg, send);
      if (result.error) { fail(result.error, { fatal: msg.t !== 'create' }); return; }
      player = result.player;
      return;
    }

    if (!player || !player.room) { fail("Vous n'êtes dans aucune partie."); return; }
    const { room, color } = player;
    const report = (result) => { if (result && result.error) fail(result.error); };
    switch (msg.t) {
      case 'move': {
        const result = room.play(color, msg.uci, msg.ply);
        if (result.error) {
          fail(result.error);
          if (result.resync) send(room.stateFor(color));
        }
        break;
      }
      case 'resign': room.resign(color); break;
      case 'draw': room.offerDraw(color); break;
      case 'draw_decline': room.declineDraw(color); break;
      case 'chat': report(room.say(color, msg.text)); break;
      case 'react': report(room.react(color, msg.key)); break;
      case 'rematch': report(room.offerRematch(color)); break;
      case 'rematch_decline': room.declineRematch(color); break;
      default: fail('Commande inconnue.');
    }
  }

  function onClose() {
    if (!player || !player.room) return;
    const { room, color } = player;
    // Si le joueur s'est déjà reconnecté ailleurs, cette vieille connexion ne compte plus.
    if (room.players[color] === player && player.send === send) room.disconnected(color);
    player = null;
  }

  return { onMessage, onClose };
}

module.exports = { createConnection, MAX_MESSAGE_BYTES };
