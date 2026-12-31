import { useSyncExternalStore } from 'react';
import { TERMS_VERSION } from '../pages/Legal';
import { getProfile, replaceProfile, updateProfile } from './profile';
import { clearPendingPlacement, pendingPlacement } from './placement';
import type { PlacementAnswer, PlacementResult } from '../../../shared/placement';

// Compte du joueur : connexion par email ou Google, profil sauvegardé sur le serveur.
export interface User {
  id: string; email: string | null; name: string; google: boolean; password: boolean;
  admin?: boolean;        // créateur du jeu : accès à la page Admin
  // en ligne : elo, ratedGames, games… ; contre l'IA : ai*
  elo: number; ratedGames?: number; needLevel?: boolean; games: number; wins: number; draws: number; losses: number;
  aiElo?: number; aiRatedGames?: number; aiGames?: number; aiWins?: number; aiDraws?: number; aiLosses?: number;
  placementElo?: number | null;      // test de niveau : null tant qu'il n'est pas fait
  details?: Details;
}
export interface Details {
  firstName: string; gender: '' | 'f' | 'm' | 'x'; birthday: string; country: string; city: string;
  phone: string; contactOk: boolean; bio: string;
}
// Le jeton de session est dans un cookie HttpOnly posé par le serveur (30 jours) :
// le JavaScript de la page ne le voit jamais. Ici, on ne garde que le compte, pour l'affichage.
interface Session { user: User }
interface AccountReply { user: User; profile: Record<string, unknown> | null; welcome?: { coins: number; gems: number }; gift?: { coins: number; gems: number } }

// Bonus de bienvenue que le serveur vient de donner : la page l'affiche une fois
const welcomeListeners = new Set<(b: { coins: number; gems: number }) => void>();
export const onWelcome = (f: (b: { coins: number; gems: number }) => void) => { welcomeListeners.add(f); return () => { welcomeListeners.delete(f); }; };
// cadeau pour tous : la même fenêtre, avec son propre texte
const giftListeners = new Set<(b: { coins: number; gems: number }) => void>();
export const onGiftForAll = (f: (b: { coins: number; gems: number }) => void) => { giftListeners.add(f); return () => { giftListeners.delete(f); }; };

const API = import.meta.env.VITE_API_URL ?? '/api';
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
const KEY = 'shmd.session';

// Ancienne version du site : le jeton était gardé dans le navigateur. On l'envoie encore
// jusqu'à ce que /me réponde (le serveur pose alors le cookie), puis on l'efface.
let legacyToken: string | null = null;
let session: Session | null = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!saved?.user) return null;
    if (typeof saved.token === 'string') legacyToken = saved.token;
    return { user: saved.user };
  } catch { return null; }
})();
const listeners = new Set<() => void>();

function setSession(s: Session | null) {
  session = s;
  if (!s) legacyToken = null;
  try {
    if (!s) localStorage.removeItem(KEY);
    // tant que le cookie n'a pas remplacé l'ancien jeton, on garde celui-ci en réserve
    else localStorage.setItem(KEY, JSON.stringify(legacyToken ? { ...s, token: legacyToken } : s));
  } catch { /* rien */ }
  listeners.forEach((l) => l());
}

export function useSession() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => session);
}

export async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API + path, {
      ...init,
      credentials: 'include',               // envoie le cookie de session
      headers: {
        'Content-Type': 'application/json',
        ...(legacyToken ? { Authorization: `Bearer ${legacyToken}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new Error('Serveur injoignable. Vérifie ta connexion.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && session && path !== '/login') { setSession(null); replaceProfile(null); }
  if (!res.ok) throw new Error(data.error ?? 'Erreur du serveur.');
  return data as T;
}

export const getSession = () => session;

// Adresse WebSocket d'une route de l'API (salon, partie) ; le navigateur y joint le cookie.
export function wsUrl(path: string) {
  const url = new URL(API + path, location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}

// Copie du site sur une autre adresse (ex. Vercel) : les WebSocket vont directement au serveur
// (VITE_WS_ORIGIN), qui ne reçoit pas le cookie. On demande d'abord un ticket (60 s, une fois).
const WS_ORIGIN = import.meta.env.VITE_WS_ORIGIN ?? '';

class TicketSocket {
  onopen: ((e: Event) => void) | null = null;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onclose: ((e: CloseEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  private sock: WebSocket | null = null;
  private done = false;

  constructor(path: string) {
    call<{ ticket: string }>('/ws-ticket', { method: 'POST' }).then(({ ticket }) => {
      if (this.done) return;
      const url = `${WS_ORIGIN}/api${path}${path.includes('?') ? '&' : '?'}ticket=${ticket}`;
      const s = new WebSocket(url);
      this.sock = s;
      s.onopen = (e) => this.onopen?.(e);
      s.onmessage = (e) => this.onmessage?.(e);
      s.onerror = (e) => this.onerror?.(e);
      s.onclose = (e) => { this.done = true; this.onclose?.(e); };
    }).catch(() => this.finish());
  }

  get readyState() {
    if (this.sock) return this.sock.readyState;
    return this.done ? WebSocket.CLOSED : WebSocket.CONNECTING;
  }

  send(data: string) { this.sock?.send(data); }

  close(code?: number, reason?: string) {
    if (this.sock) this.sock.close(code, reason);
    else this.finish();
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    setTimeout(() => this.onclose?.(new CloseEvent('close', { code: 1006 })), 0);
  }
}

export function openSocket(path: string): WebSocket {
  if (!WS_ORIGIN) return new WebSocket(wsUrl(path));
  return new TicketSocket(path) as unknown as WebSocket;
}

// Profil d'invité envoyé à l'inscription, pour garder jetons et achats.
function guestProgress() {
  const { name: _name, ...rest } = getProfile();
  return rest;
}

function applyAccount(reply: AccountReply) {
  if (reply.profile) replaceProfile({ ...reply.profile, name: reply.user.name });
  else updateProfile({ name: reply.user.name });
  setSession({ user: reply.user });
  if (reply.welcome) welcomeListeners.forEach((f) => f(reply.welcome!));
  if (reply.gift) giftListeners.forEach((f) => f(reply.gift!));
}

// Après inscription, connexion ou /me : le cookie est posé, l'ancien jeton ne sert plus.
function signedIn(reply: AccountReply) {
  legacyToken = null;
  applyAccount(reply);
  // test de niveau fait en invité : on l'envoie maintenant
  const pending = pendingPlacement();
  if (pending && reply.user.placementElo == null) {
    submitPlacement(pending).then((r) => placementListeners.forEach((f) => f(r)), () => {}).finally(clearPendingPlacement);
  } else if (pending) clearPendingPlacement();
}

// Test de niveau : le serveur recorrige et fixe l'Elo de départ (une seule fois)
const placementListeners = new Set<(r: PlacementResult) => void>();
export const onPlacementSaved = (f: (r: PlacementResult) => void) => { placementListeners.add(f); return () => { placementListeners.delete(f); }; };
export async function submitPlacement(answers: PlacementAnswer[]) {
  const reply = await call<AccountReply & { placement: PlacementResult }>('/placement', { method: 'POST', body: JSON.stringify({ answers }) });
  applyAccount(reply);
  return reply.placement;
}

export async function register(email: string, name: string, password: string) {
  signedIn(await call<AccountReply>('/register', {
    method: 'POST', body: JSON.stringify({ email, name, password, profile: guestProgress(), terms: TERMS_VERSION }),
  }));
}

export async function login(email: string, password: string) {
  signedIn(await call<AccountReply>('/login', { method: 'POST', body: JSON.stringify({ email, password }) }));
}

export async function loginWithGoogle(credential: string) {
  signedIn(await call<AccountReply>('/google', {
    method: 'POST', body: JSON.stringify({ credential, profile: guestProgress(), terms: TERMS_VERSION }),
  }));
}

export async function saveDetails(details: Details) {
  applyAccount(await call<AccountReply>('/details', { method: 'PUT', body: JSON.stringify(details) }));
}

// Niveau choisi après l'inscription (compte Google, ancien compte)
export async function chooseLevel(level: number) {
  applyAccount(await call<AccountReply>('/level', { method: 'PUT', body: JSON.stringify({ level }) }));
}

export async function rename(name: string) {
  applyAccount(await call<AccountReply>('/name', { method: 'PUT', body: JSON.stringify({ name }) }));
}

// Nouveau mot de passe (il faut l'ancien). Renvoie le nombre d'autres appareils déconnectés.
export async function changePassword(current: string, password: string) {
  const r = await call<{ ok: true; signedOut: number }>('/password', {
    method: 'PUT', body: JSON.stringify({ current, password }),
  });
  return r.signedOut;
}

export async function logout() {
  try { await call('/logout', { method: 'POST' }); } catch { /* on se déconnecte quand même */ }
  setSession(null);
  replaceProfile(null);
}

// Au démarrage : on demande le compte au serveur. Le cookie suffit, même si la copie
// locale a été effacée (Safari efface ce stockage après 7 jours sans visite).
export async function refreshAccount() {
  try { signedIn(await call<AccountReply>('/me')); } catch { /* invité, ou hors ligne : on garde la copie locale */ }
}
