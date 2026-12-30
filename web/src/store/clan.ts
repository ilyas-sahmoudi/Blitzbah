import { useSyncExternalStore } from 'react';
import { call } from './auth';
import { loadOverview } from './chat';

// Mon clan : infos, membres et actions (créer, rejoindre, quitter, exclure, nommer chef, réglages).
export interface Clan {
  id: string; name: string; tag: string; emblem: string; color: string; description: string;
  open: boolean; points: number; members: number; createdAt: number; code?: string; rank?: number;
}
export interface ClanMember { id: string; name: string; elo: number; role: 'chef' | 'membre'; points: number; online: boolean; avatar: string; frame: string }
interface Mine { clan: Clan | null; role?: 'chef' | 'membre'; members?: ClanMember[] }

export const CLAN_EMBLEMS = ['♞', '♜', '♛', '♚', '♝', '♟', '🦁', '🦅', '🐺', '🐉', '⚔️', '🛡️', '👑', '🔥', '⭐', '🌙', '🌊', '⚡', '🏰', '🎯'];
export const CLAN_COLORS = ['#f5c542', '#e05252', '#4fa3e0', '#4cc38a', '#a970ff', '#ff8c42', '#e8649a', '#dfe3ea'];
export const CLAN_MAX = 30;

let state: { mine: Mine | null; loading: boolean } = { mine: null, loading: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<typeof state>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
export const useClan = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);

const apply = (m: Mine) => { set({ mine: m, loading: false }); loadOverview(); return m; };
const post = (path: string, data: unknown = {}) => call<Mine>(path, { method: 'POST', body: JSON.stringify(data) }).then(apply);

export async function loadClan() {
  set({ loading: true });
  try { apply(await call<Mine>('/clans/mine')); } catch { set({ loading: false }); }
}
export const resetClan = () => set({ mine: null });
export const createClan = (data: { name: string; tag: string; emblem: string; color: string; description: string; open: boolean }) => post('/clans', data);
export const joinClan = (data: { id?: string; code?: string }) => post('/clans/join', data);
export const leaveClan = () => post('/clans/leave');
export const kickMember = (id: string) => post('/clans/kick', { id });
export const promoteMember = (id: string) => post('/clans/promote', { id });
export const updateClan = (data: Partial<{ description: string; emblem: string; color: string; open: boolean; newCode: boolean }>) =>
  call<Mine>('/clans/mine', { method: 'PUT', body: JSON.stringify(data) }).then(apply);
export const searchClans = (q: string) => call<{ clans: Clan[] }>(`/clans?q=${encodeURIComponent(q)}`).then((r) => r.clans);

export interface ClanRankRow extends Clan { rank: number }
export const clanRanking = () => call<{ top: ClanRankRow[]; me: { rank: number; id: string; name: string; tag: string; points: number } | null }>('/clans/ranking');
