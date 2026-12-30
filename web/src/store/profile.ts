import { useSyncExternalStore } from 'react';

import type { Wallet } from '../../../shared/economy';

// Profil du joueur : pseudo + portefeuille (jetons, objets, missions…).
// Connecté, le serveur fait foi ; en invité, tout reste dans ce navigateur.
export interface Profile extends Wallet {
  name: string;
  avatar: string;
  notifications: number;
  guestElo?: number;      // invité : Elo estimé dans ce navigateur, pour choisir l'IA (le compte a son vrai Elo)
  guestGames?: number;
  logoAvatar?: boolean;   // l'ancien avatar de départ a déjà été remplacé par le logo
}
export const GUEST_START_ELO = 800;   // comme les comptes : la 1re partie place le joueur

const KEY = 'shmd.profile';
const initial: Profile = { name: 'Joueur', avatar: '♞', coins: 100, gems: 5, xp: 0, notifications: 1,
  owned: [],
  equipped: { board: 'board-sigma', pieces: 'pieces-classique', avatar: 'avatar-logo',
    frame: 'frame-aucun', effect: 'effect-aucun', victory: 'victory-aucun' } };
function load(): Profile {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    // ancien avatar de départ (cavalier) : remplacé une fois par le logo du jeu
    if (saved.equipped?.avatar === 'avatar-cavalier' && !saved.logoAvatar) saved.equipped.avatar = 'avatar-logo';
    saved.logoAvatar = true;
    return { ...initial, ...saved, equipped: { ...initial.equipped, ...saved.equipped } };
  } catch { return initial; }
}
let profile: Profile = load();
export const initialEquipped = initial.equipped;
const listeners = new Set<() => void>();

export function updateProfile(change: Partial<Profile> | ((p: Profile) => Partial<Profile>)) {
  const patch = typeof change === 'function' ? change(profile) : change;
  profile = { ...profile, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* stockage indisponible */ }
  listeners.forEach((l) => l());
}

// Remplace tout le profil (connexion, déconnexion).
export function replaceProfile(next: Partial<Profile> | null) {
  profile = next ? { ...initial, ...next, equipped: { ...initial.equipped, ...(next.equipped ?? {}) } } : { ...initial };
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* stockage indisponible */ }
  listeners.forEach((l) => l());
}

export function getProfile() { return profile; }

export function onProfileChange(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function useProfile(): Profile {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => profile,
  );
}

// Niveau : chaque niveau demande un peu plus d'XP que le précédent.
export function levelOf(xp: number) {
  let level = 1, need = 100, rest = xp;
  while (rest >= need) { rest -= need; level++; need = Math.round(need * 1.25); }
  return { level, progress: rest / need, need, rest };
}
