import { useSyncExternalStore } from 'react';
import { t } from '../i18n';
import { toast } from '../components/Toast';
import { getSession, wsUrl } from './auth';
import { loadOverview, onChatEvent, resetChat } from './chat';
import { loadClan, resetClan } from './clan';

// Connexion au salon : amis en ligne, partie rapide, invitations.
export interface Opponent { id: string; name: string; elo: number; avatar: string; frame: string }
export interface Invite { from: Opponent; code: string; base: number; inc: number }
export interface Match { code: string; color: 'w' | 'b'; opponent: Opponent }

interface LobbyState {
  connected: boolean;
  online: string[];                              // amis connectés
  queue: { base: number; inc: number; since: number } | null;
  invite: Invite | null;
}

let state: LobbyState = { connected: false, online: [], queue: null, invite: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<LobbyState>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
export const useLobby = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);

let ws: WebSocket | null = null;
let retry = 0;
let ping = 0;
let wanted = false;
const matchHandlers = new Set<(m: Match) => void>();
const friendHandlers = new Set<() => void>();
export const onMatch = (h: (m: Match) => void) => { matchHandlers.add(h); return () => { matchHandlers.delete(h); }; };
export const onFriendsChange = (h: () => void) => { friendHandlers.add(h); return () => { friendHandlers.delete(h); }; };

function send(msg: unknown) {
  if (ws?.readyState === WebSocket.OPEN) { ws.send(JSON.stringify(msg)); return true; }
  return false;
}

export function connectLobby() {
  wanted = true;
  if (!getSession() || ws) return;
  ws = new WebSocket(wsUrl('/lobby'));
  ws.onopen = () => {
    retry = 0;
    set({ connected: true });
    clearInterval(ping);
    ping = window.setInterval(() => send({ t: 'ping' }), 25000);
  };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    switch (m.t) {
      case 'hello': set({ online: m.online }); loadOverview(); break;
      case 'presence':
        set({ online: m.online ? [...new Set([...state.online, m.id])] : state.online.filter((id) => id !== m.id) });
        break;
      case 'queued': set({ queue: { base: m.base, inc: m.inc, since: Date.now() } }); break;
      case 'unqueued': set({ queue: null }); break;
      case 'match': set({ queue: null }); matchHandlers.forEach((h) => h(m)); break;
      case 'invited': set({ invite: { from: m.from, code: m.code, base: m.base, inc: m.inc } }); break;
      case 'invite-declined': toast(t('{name} a refusé ton défi.', { name: m.by })); break;
      case 'friend-request': toast(t('{name} veut devenir ton ami.', { name: m.from })); friendHandlers.forEach((h) => h()); break;
      case 'friend-accepted': toast(t('{name} a accepté ta demande d\u2019ami !', { name: m.by }), 'ok'); friendHandlers.forEach((h) => h()); break;
      case 'chat': onChatEvent(m); break;
      case 'clan':
        if (m.event === 'join') toast(t('{name} a rejoint ton clan !', { name: m.name }), 'ok');
        else if (m.event === 'leave') toast(t('{name} a quitté ton clan.', { name: m.name }));
        else if (m.event === 'kicked') toast(t('Tu as été retiré du clan {clan}.', { clan: m.clan }));
        else if (m.event === 'chef') toast(t('Tu es maintenant le chef du clan {clan} !', { clan: m.clan }), 'ok');
        loadClan();
        break;
      case 'error': toast(m.error, 'error'); break;
    }
  };
  ws.onclose = () => {
    ws = null;
    clearInterval(ping);
    set({ connected: false, queue: null });
    if (wanted && getSession()) setTimeout(connectLobby, Math.min(30000, 1000 * 2 ** retry++));
  };
}

export function disconnectLobby() {
  wanted = false;
  ws?.close();
  ws = null;
  set({ connected: false, online: [], queue: null, invite: null });
  resetChat();
  resetClan();
}

export const joinQueue = (base: number, inc: number) => send({ t: 'queue', base, inc }) || toast('Connexion au serveur en cours…');
export const leaveQueue = () => { send({ t: 'unqueue' }); set({ queue: null }); };
export const inviteFriend = (to: string, code: string, base: number, inc: number) => send({ t: 'invite', to, code, base, inc });
export const declineInvite = () => { if (state.invite) send({ t: 'invite-decline', to: state.invite.from.id }); set({ invite: null }); };
export const clearInvite = () => set({ invite: null });
// La liste d'amis du serveur dit qui est connecté : on complète la présence.
export const markOnline = (ids: string[]) => set({ online: [...new Set([...state.online, ...ids])] });
