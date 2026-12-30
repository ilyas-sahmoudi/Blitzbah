import { useSyncExternalStore } from 'react';
import { t } from '../i18n';
import { toast } from '../components/Toast';
import { ui } from '../game/sound';
import { call } from './auth';

// Chat entre amis et chat de clan. 'clan' ou l'id d'un ami désigne une conversation.
export type Target = 'clan' | string;
export interface ChatUser { id: string; name: string; avatar: string; frame: string }
export interface Message { id: number; text: string; at: number; from: ChatUser }
interface Last { text: string; at: number; mine: boolean }
export interface Overview {
  dms: { friendId: string; unread: number; last: Last }[];
  clan: { id: string; name: string; tag: string; emblem: string; color: string; unread: number; last: Last | null } | null;
  blocked: { id: string; name: string }[];
}
interface Conversation { messages: Message[]; more: boolean; loading: boolean }

interface ChatState {
  open: boolean;
  tab: 'friends' | 'clan';
  current: Target | null;                      // conversation ouverte dans le panneau
  overview: Overview | null;
  conversations: Record<string, Conversation>;
}

let state: ChatState = { open: false, tab: 'friends', current: null, overview: null, conversations: {} };
const listeners = new Set<() => void>();
const set = (patch: Partial<ChatState>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
export const useChat = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);

export const unreadTotal = (o: Overview | null) => (o ? o.dms.reduce((n, d) => n + d.unread, 0) + (o.clan?.unread ?? 0) : 0);
export const useUnread = () => unreadTotal(useChat().overview);

export async function loadOverview() {
  try { set({ overview: await call<Overview>('/chat') }); } catch { /* pas connecté ou hors ligne */ }
}
export const resetChat = () => set({ open: false, current: null, overview: null, conversations: {} });

export function openChat(target?: Target) {
  const tab = target === 'clan' ? 'clan' : target ? 'friends' : state.tab;
  set({ open: true, tab, current: target ?? (tab === state.tab ? state.current : null) });
  loadOverview();
  if (target) loadMessages(target);
}
export const closeChat = () => set({ open: false });
export const setChatTab = (tab: ChatState['tab']) => set({ tab, current: tab === 'clan' ? 'clan' : null });
export const setCurrent = (current: Target | null) => { set({ current }); if (current) loadMessages(current); };

function patchConv(target: Target, patch: Partial<Conversation>) {
  const old = state.conversations[target] ?? { messages: [], more: false, loading: false };
  set({ conversations: { ...state.conversations, [target]: { ...old, ...patch } } });
}
function clearUnread(target: Target) {
  const o = state.overview;
  if (!o) return;
  set({ overview: target === 'clan'
    ? { ...o, clan: o.clan ? { ...o.clan, unread: 0 } : null }
    : { ...o, dms: o.dms.map((d) => (d.friendId === target ? { ...d, unread: 0 } : d)) } });
}

export async function loadMessages(target: Target, older = false) {
  const conv = state.conversations[target];
  if (conv?.loading) return;
  const before = older && conv?.messages.length ? conv.messages[0].id : 0;
  patchConv(target, { loading: true });
  try {
    const r = await call<{ messages: Message[]; more: boolean }>(`/chat/messages?with=${encodeURIComponent(target)}${before ? `&before=${before}` : ''}`);
    const messages = older ? [...r.messages, ...(state.conversations[target]?.messages ?? [])] : r.messages;
    patchConv(target, { messages, more: r.more, loading: false });
    if (!older) clearUnread(target);
  } catch (e) {
    patchConv(target, { loading: false });
    toast((e as Error).message, 'error');
  }
}

export async function sendMessage(target: Target, text: string) {
  const r = await call<{ message: Message }>('/chat/messages', { method: 'POST', body: JSON.stringify({ with: target, text }) });
  addMessage(target, r.message, true);
  return r.message;
}

function addMessage(target: Target, m: Message, mine: boolean) {
  const conv = state.conversations[target];
  if (conv && !conv.messages.some((x) => x.id === m.id)) patchConv(target, { messages: [...conv.messages, m] });
  const o = state.overview;
  if (!o) return;
  const visible = state.open && state.current === target && document.visibilityState === 'visible';
  const last = { text: m.text, at: m.at, mine };
  if (target === 'clan') {
    if (o.clan) set({ overview: { ...o, clan: { ...o.clan, last, unread: mine || visible ? o.clan.unread : o.clan.unread + 1 } } });
  } else {
    const has = o.dms.some((d) => d.friendId === target);
    const dms = has
      ? o.dms.map((d) => (d.friendId === target ? { ...d, last, unread: mine || visible ? d.unread : d.unread + 1 } : d))
      : [...o.dms, { friendId: target, last, unread: mine || visible ? 0 : 1 }];
    set({ overview: { ...o, dms } });
  }
  if (!mine && visible) call('/chat/read', { method: 'POST', body: JSON.stringify({ with: target }) }).catch(() => {});
}

// Message reçu par le salon (WebSocket)
export function onChatEvent(m: { with: Target; message: Message }) {
  addMessage(m.with, m.message, false);
  const visible = state.open && state.current === m.with;
  if (!visible) {
    ui('tab');
    const where = m.with === 'clan' ? `${state.overview?.clan?.emblem ?? '🛡️'} ${m.message.from.name}` : `💬 ${m.message.from.name}`;
    toast(`${where} : ${m.message.text.slice(0, 80)}`);
  }
}

export async function blockPlayer(id: string) {
  set({ overview: await call<Overview>('/block', { method: 'POST', body: JSON.stringify({ id }) }), current: null });
  toast(t('Joueur bloqué.'), 'ok');
}
export async function unblockPlayer(id: string) {
  set({ overview: await call<Overview>(`/block/${id}`, { method: 'DELETE' }) });
}
export async function reportPlayer(id: string, reason: string, messageId?: number, excerpt?: string) {
  await call('/report', { method: 'POST', body: JSON.stringify({ id, reason, messageId, excerpt }) });
  toast(t('Merci, le signalement a été envoyé.'), 'ok');
}

// Les règles du chat, affichées la première fois
const RULES = 'shmd.chatRules';
export const rulesSeen = () => { try { return localStorage.getItem(RULES) === '1'; } catch { return true; } };
export const acceptRules = () => { try { localStorage.setItem(RULES, '1'); } catch { /* navigation privée */ } listeners.forEach((l) => l()); };
