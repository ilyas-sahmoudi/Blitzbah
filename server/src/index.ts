// API des comptes Blitzbah : inscription, connexion (email ou Google) et sauvegarde du profil.
import { apply, GIFT_FOR_ALL, newWallet, pickSpin, sanitizeGuest, TROPHIES, WELCOME_BONUS, type Action, type Wallet } from '../../shared/economy';
import { ITEMS, findItem } from '../../shared/catalog';
import { AI_LEVELS, BOT_ELO, botId, botLevel, DEFAULT_ELO, kGames, newElo, scoreOf, START_LEVELS } from '../../shared/elo';
import { gradePlacement } from '../../shared/placement';
import puzzlesData from '../../web/public/puzzles.json';
import { engine } from './engine';
import { Lobby, newCode } from './lobby';
import { GameRoom, type Player } from './room';
import { HttpError } from './http';
import { adminIds, avatarFor, DEFAULT_AVATAR } from './cosmetics';
import {
  adminReportAction, adminReports, block, blockedEither, chatMessages, chatOverview, chatRead, chatSend, clanCreate,
  clanJoin, clanKick, clanLeave, clanMine, clanPointsForAi, clanPromote, clanRanking, clanSearch, clanUpdate, report, unblock,
} from './social';
export { Lobby, GameRoom };

export interface Env {
  DB: D1Database;
  LOBBY: DurableObjectNamespace;
  ROOM: DurableObjectNamespace;
  ALLOWED_ORIGINS: string;
  GOOGLE_CLIENT_ID: string;
  ADMIN_EMAILS: string;
  AI?: Ai;                                  // Workers AI (coach) ; absent en local sans connexion
}

const SESSION_DAYS = 30;
const RENEW_DAYS = 15;                      // session prolongée si elle expire dans moins de 15 jours
const COOKIE = 'shmd_session';
const PBKDF2_ITERATIONS = 100_000;          // maximum accepté par Workers
const MAX_ATTEMPTS = 8;                     // essais de mot de passe par email…
const ATTEMPT_WINDOW = 15 * 60 * 1000;      // …sur 15 minutes
const MAX_PROFILE_BYTES = 32_000;


// Réponse d'une route accompagnée d'un cookie (Set-Cookie)
class WithCookie {
  constructor(public data: unknown, public cookie: string | null) {}
}

// ---------- Outils ----------
const enc = new TextEncoder();
const hex = (buf: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const randomHex = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));

async function sha256(text: string) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

async function hashPassword(password: string, saltHex: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/../g)!.map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256);
  return hex(bits);
}

// Comparaison en temps constant
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanEmail(v: unknown) {
  const email = String(v ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 120) throw new HttpError(400, 'Adresse email invalide.');
  return email;
}
// Pseudos réservés : personne ne peut se faire passer pour l'équipe du jeu ou pour l'IA.
const RESERVED = ['admin', 'administrateur', 'moderateur', 'support', 'shmd', 'shmdchess', 'blitzbah', 'systeme', 'invite', 'joueur', 'ia', 'bot', 'joueursupprime'];
const squash = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ _.-]/g, '');
function cleanName(v: unknown) {
  const name = String(v ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 3 || name.length > 20) throw new HttpError(400, 'Le pseudo doit faire entre 3 et 20 caractères.');
  if (!/^[\p{L}\p{N} _.-]+$/u.test(name)) throw new HttpError(400, 'Lettres, chiffres, espace, point, tiret ou _ seulement.');
  const s = squash(name);
  if (RESERVED.includes(s) || s.includes('admin') || s.startsWith('shmd') || s.startsWith('blitzbah')) throw new HttpError(400, 'Ce pseudo est réservé.');
  return name;
}
function cleanPassword(v: unknown) {
  const password = String(v ?? '');
  if (password.length < 8) throw new HttpError(400, 'Le mot de passe doit faire au moins 8 caractères.');
  if (password.length > 200) throw new HttpError(400, 'Mot de passe trop long.');
  return password;
}
function cleanTerms(v: unknown) {
  const t = String(v ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) throw new HttpError(400, 'Tu dois accepter les conditions d\u2019utilisation.');
  return t;
}
// Niveau choisi (Elo de départ) ; null si le joueur n'a rien choisi
function cleanLevel(v: unknown) {
  if (v === undefined || v === null) return null;
  if (!START_LEVELS.some((l) => l.elo === v)) throw new HttpError(400, 'Niveau inconnu.');
  return v as number;
}
function cleanProfile(v: unknown) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const text = JSON.stringify(v);
  if (text.length > MAX_PROFILE_BYTES) throw new HttpError(413, 'Profil trop volumineux.');
  return text;
}

async function body(req: Request): Promise<Record<string, unknown>> {
  try { return await req.json(); } catch { throw new HttpError(400, 'Requête invalide.'); }
}

// ---------- Sessions ----------
async function createSession(env: Env, userId: string) {
  const token = randomHex(32);
  const expires = Date.now() + SESSION_DAYS * 86400_000;
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, expires).run();
  // ménage des sessions expirées de ce joueur
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?').bind(userId, Date.now()).run();
  return token;
}

// Cookie de session : HttpOnly (illisible par le JavaScript de la page), 30 jours.
// Secure sauf en local (http://127.0.0.1 avec wrangler dev).
function sessionCookie(req: Request, token: string, maxAge = SESSION_DAYS * 86400) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${token}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function readCookie(req: Request) {
  for (const part of (req.headers.get('Cookie') ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return '';
}

// Jeton : le cookie d'abord ; l'en-tête Bearer reste accepté pour les anciennes
// sessions gardées dans le navigateur (elles reçoivent un cookie au passage).
function readToken(req: Request) {
  const cookie = readCookie(req);
  if (cookie) return { token: cookie, fromCookie: true };
  const auth = req.headers.get('Authorization') ?? '';
  return { token: auth.startsWith('Bearer ') ? auth.slice(7) : '', fromCookie: false };
}

async function currentUser(env: Env, req: Request) {
  const { token, fromCookie } = readToken(req);
  if (!/^[0-9a-f]{64}$/.test(token)) throw new HttpError(401, 'Non connecté.');
  const hash = await sha256(token);
  const row = await env.DB.prepare(
    'SELECT u.id, u.email, u.name, u.google_sub, u.pass_hash, u.last_seen, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?',
  ).bind(hash).first<{ id: string; email: string | null; name: string; google_sub: string | null; pass_hash: string | null; last_seen: number | null; expires_at: number }>();
  if (!row || row.expires_at < Date.now()) throw new HttpError(401, 'Session expirée, reconnecte-toi.');
  // dernière activité, pour la page Admin (au plus une écriture par minute et par joueur)
  if (!row.last_seen || Date.now() - row.last_seen > 60_000)
    await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), row.id).run();
  return { ...row, tokenHash: hash, token, fromCookie };
}

// Ticket WebSocket (copie du site sur une autre adresse, ex. Vercel) : 60 s, une seule fois.
const WS_TICKET_MS = 60_000;
async function createWsTicket(env: Env, userId: string) {
  const ticket = randomHex(32);
  await env.DB.prepare('INSERT INTO ws_tickets (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(ticket), userId, Date.now() + WS_TICKET_MS).run();
  if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM ws_tickets WHERE expires_at < ?').bind(Date.now()).run();
  return { ticket };
}

async function userFromWsTicket(env: Env, ticket: string) {
  if (!/^[0-9a-f]{64}$/.test(ticket)) throw new HttpError(401, 'Non connecté.');
  const hash = await sha256(ticket);
  const row = await env.DB.prepare('DELETE FROM ws_tickets WHERE token_hash = ? RETURNING user_id, expires_at')
    .bind(hash).first<{ user_id: string; expires_at: number }>();
  if (!row || row.expires_at < Date.now()) throw new HttpError(401, 'Ticket expiré, reconnecte-toi.');
  return { id: row.user_id };
}

// Session glissante : tant que le joueur revient, il reste connecté.
async function renewSession(env: Env, req: Request, me: Awaited<ReturnType<typeof currentUser>>) {
  const soon = me.expires_at - Date.now() < RENEW_DAYS * 86400_000;
  if (!soon && me.fromCookie) return null;
  if (soon) {
    await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?')
      .bind(Date.now() + SESSION_DAYS * 86400_000, me.tokenHash).run();
  }
  return sessionCookie(req, me.token);
}

async function account(env: Env, userId: string) {
  const user = await env.DB.prepare(
    `SELECT id, email, name, google_sub, pass_hash, elo, level, rated_games, games, wins, draws, losses,
            ai_elo, ai_rated_games, ai_games, ai_wins, ai_draws, ai_losses, placement_elo,
            first_name, gender, birthday, country, city, phone, contact_ok, bio FROM users WHERE id = ?`,
  ).bind(userId).first<{ id: string; email: string | null; name: string; google_sub: string | null; pass_hash: string | null;
      elo: number; level: number | null; rated_games: number; games: number; wins: number; draws: number; losses: number;
      ai_elo: number; ai_rated_games: number; ai_games: number; ai_wins: number; ai_draws: number; ai_losses: number; placement_elo: number | null; first_name: string | null; gender: string | null;
      birthday: string | null; country: string | null; city: string | null; phone: string | null; contact_ok: number; bio: string | null }>();
  const welcome = await grantWelcome(env, userId);
  const gift = await grantGiftForAll(env, userId);
  const prof = await env.DB.prepare('SELECT data FROM profiles WHERE user_id = ?').bind(userId).first<{ data: string }>();
  return {
    ...(welcome ? { welcome: WELCOME_BONUS } : {}),
    ...(gift ? { gift: GIFT_FOR_ALL } : {}),
    user: { id: user!.id, email: user!.email, name: user!.name, google: !!user!.google_sub, password: !!user!.pass_hash, admin: isAdmin(env, user!),
      // en ligne : elo, ratedGames, games… ; contre l'IA : ai*. Plus de niveau à choisir : la 1re partie place le joueur.
      elo: user!.elo, ratedGames: user!.rated_games, needLevel: false, games: user!.games, wins: user!.wins, draws: user!.draws, losses: user!.losses,
      aiElo: user!.ai_elo, aiRatedGames: user!.ai_rated_games, aiGames: user!.ai_games, aiWins: user!.ai_wins, aiDraws: user!.ai_draws, aiLosses: user!.ai_losses,
      // test de niveau : fait ou pas, et l'Elo qu'il a donné
      placementElo: user!.placement_elo,
      details: { firstName: user!.first_name ?? '', gender: user!.gender ?? '', birthday: user!.birthday ?? '', country: user!.country ?? '',
        city: user!.city ?? '', phone: user!.phone ?? '', contactOk: !!user!.contact_ok, bio: user!.bio ?? '' } },
    profile: prof ? await adminify(env, userId, { ...newWallet(), ...JSON.parse(prof.data) }) : null,
  };
}

// Bonus de bienvenue, une seule fois par compte. Tout se fait dans une seule requête SQL :
// la condition empêche de le donner deux fois, et rien d'autre du profil n'est réécrit.
// Renvoie vrai s'il vient d'être donné.
async function grantWelcome(env: Env, userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const { meta } = await env.DB.prepare(
    `UPDATE profiles SET data = json_set(data,
        '$.coins', COALESCE(json_extract(data, '$.coins'), 100) + ?,
        '$.gems', COALESCE(json_extract(data, '$.gems'), 5) + ?,
        '$.welcome', ?), updated_at = ?
      WHERE user_id = ? AND json_extract(data, '$.welcome') IS NULL`,
  ).bind(WELCOME_BONUS.coins, WELCOME_BONUS.gems, today, Date.now(), userId).run();
  if ((meta.changes ?? 0) > 0) return true;
  // compte sans profil enregistré : on le crée avec le bonus
  const w = newWallet();
  const { meta: ins } = await env.DB.prepare('INSERT INTO profiles (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO NOTHING')
    .bind(userId, JSON.stringify({ ...w, coins: w.coins + WELCOME_BONUS.coins, gems: w.gems + WELCOME_BONUS.gems, welcome: today }), Date.now()).run();
  return (ins.changes ?? 0) > 0;
}

// Cadeau pour tous (10 000 jetons + 2 000 gemmes), une seule fois par compte, de la même façon :
// une seule requête, qui n'ajoute que ces montants et la date, et seulement si le cadeau n'a pas encore été donné.
async function grantGiftForAll(env: Env, userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const { meta } = await env.DB.prepare(
    `UPDATE profiles SET data = json_set(data,
        '$.coins', COALESCE(json_extract(data, '$.coins'), 100) + ?,
        '$.gems', COALESCE(json_extract(data, '$.gems'), 5) + ?,
        '$.allGift', ?), updated_at = ?
      WHERE user_id = ? AND json_extract(data, '$.allGift') IS NULL`,
  ).bind(GIFT_FOR_ALL.coins, GIFT_FOR_ALL.gems, today, Date.now(), userId).run();
  return (meta.changes ?? 0) > 0;
}

export async function saveProfile(env: Env, userId: string, text: string) {
  await env.DB.prepare(
    'INSERT INTO profiles (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  ).bind(userId, text, Date.now()).run();
}

async function nameTaken(env: Env, name: string) {
  return !!(await env.DB.prepare('SELECT 1 FROM users WHERE name = ? COLLATE NOCASE').bind(name).first());
}
// La base refuse un pseudo déjà pris (index unique) : même message que la vérification.
const isNameClash = (e: unknown) => /UNIQUE constraint failed: users\.name/i.test(String((e as Error)?.message ?? e));

// Vérification en direct pendant que le joueur tape son pseudo, avec des idées s'il est pris.
async function checkName(env: Env, raw: string) {
  let name: string;
  try { name = cleanName(raw); } catch (e) { return { ok: false, error: (e as HttpError).message, suggestions: [] }; }
  if (!await nameTaken(env, name)) return { ok: true, name };
  const base = name.replace(/[ _.-]+$/, '').slice(0, 15);
  const year = new Date().getFullYear();
  const ideas = [...new Set([`${base}${Math.floor(10 + Math.random() * 90)}`, `${base}_chess`, `${base}${year}`,
    `${base}${Math.floor(100 + Math.random() * 900)}`, `the_${base}`].map((n) => n.slice(0, 20)))];
  const taken = new Set((await env.DB.prepare(`SELECT name FROM users WHERE name COLLATE NOCASE IN (${ideas.map(() => '?').join(',')})`)
    .bind(...ideas).all<{ name: string }>()).results.map((r) => r.name.toLowerCase()));
  return { ok: false, error: 'Ce pseudo est déjà pris.', suggestions: ideas.filter((n) => !taken.has(n.toLowerCase())).slice(0, 3) };
}

// ---------- Routes ----------
// Après inscription ou connexion : nouvelle session, jeton dans le cookie seulement.
async function signedIn(env: Env, req: Request, userId: string, method: 'password' | 'google' | 'register') {
  const token = await createSession(env, userId);
  // historique des connexions (page Admin), gardé 30 jours
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO logins (user_id, at, method) VALUES (?, ?, ?)').bind(userId, now, method),
    env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(now, userId),
    env.DB.prepare('DELETE FROM logins WHERE at < ?').bind(now - LOGINS_DAYS * 86400_000),
  ]);
  return new WithCookie(await account(env, userId), sessionCookie(req, token));
}

async function register(env: Env, req: Request) {
  const b = await body(req);
  const email = cleanEmail(b.email);
  const name = cleanName(b.name);
  const password = cleanPassword(b.password);
  const terms = cleanTerms(b.terms);
  const profile = JSON.stringify(sanitizeGuest(b.profile as Partial<Wallet>));
  if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first())
    throw new HttpError(409, 'Un compte existe déjà avec cet email.');
  if (await nameTaken(env, name)) throw new HttpError(409, 'Ce pseudo est déjà pris.');
  const id = crypto.randomUUID();
  const salt = randomHex(16);
  await env.DB.prepare('INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at, terms_version, terms_at, elo, level) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, email, name, await hashPassword(password, salt), salt, Date.now(), terms, Date.now(), DEFAULT_ELO, null).run()
    .catch((e) => { throw isNameClash(e) ? new HttpError(409, 'Ce pseudo est déjà pris.') : e; });
  await saveProfile(env, id, profile);       // la progression d'invité suit le joueur (plafonnée)
  return signedIn(env, req, id, 'register');
}

async function login(env: Env, req: Request) {
  const b = await body(req);
  const email = cleanEmail(b.email);
  const password = String(b.password ?? '');
  const since = Date.now() - ATTEMPT_WINDOW;
  const { n } = (await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE email = ? AND at > ?')
    .bind(email, since).first<{ n: number }>())!;
  if (n >= MAX_ATTEMPTS) throw new HttpError(429, 'Trop d\u2019essais. Réessaie dans quelques minutes.');

  const user = await env.DB.prepare('SELECT id, pass_hash, pass_salt FROM users WHERE email = ?')
    .bind(email).first<{ id: string; pass_hash: string | null; pass_salt: string | null }>();
  const ok = !!user?.pass_hash && sameText(await hashPassword(password, user.pass_salt!), user.pass_hash);
  if (!ok) {
    await env.DB.prepare('INSERT INTO login_attempts (email, at) VALUES (?, ?)').bind(email, Date.now()).run();
    await env.DB.prepare('DELETE FROM login_attempts WHERE at < ?').bind(since).run();
    throw new HttpError(401, 'Email ou mot de passe incorrect.');
  }
  await env.DB.prepare('DELETE FROM login_attempts WHERE email = ?').bind(email).run();
  return signedIn(env, req, user!.id, 'password');
}

// Changement du mot de passe : il faut l'ancien. Les essais ratés comptent comme
// ceux de la connexion (même limite). Les autres appareils sont déconnectés.
// Erreurs en 400/403 et jamais 401 : le site croirait la session expirée.
async function changePassword(env: Env, req: Request, me: Awaited<ReturnType<typeof currentUser>>) {
  const b = await body(req);
  if (!me.pass_hash) throw new HttpError(400, 'Ton compte utilise Google : il n\u2019a pas de mot de passe à changer.');
  const current = String(b.current ?? '');
  const next = cleanPassword(b.password);
  const key = me.email ?? me.id;
  const since = Date.now() - ATTEMPT_WINDOW;
  const { n } = (await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE email = ? AND at > ?')
    .bind(key, since).first<{ n: number }>())!;
  if (n >= MAX_ATTEMPTS) throw new HttpError(429, 'Trop d\u2019essais. Réessaie dans quelques minutes.');

  const row = (await env.DB.prepare('SELECT pass_hash, pass_salt FROM users WHERE id = ?')
    .bind(me.id).first<{ pass_hash: string; pass_salt: string }>())!;
  if (!sameText(await hashPassword(current, row.pass_salt), row.pass_hash)) {
    await env.DB.prepare('INSERT INTO login_attempts (email, at) VALUES (?, ?)').bind(key, Date.now()).run();
    throw new HttpError(403, 'Mot de passe actuel incorrect.');
  }
  if (current === next) throw new HttpError(400, 'Le nouveau mot de passe doit être différent de l\u2019ancien.');

  const salt = randomHex(16);
  const { meta } = await env.DB.batch([
    env.DB.prepare('UPDATE users SET pass_hash = ?, pass_salt = ? WHERE id = ?').bind(await hashPassword(next, salt), salt, me.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(me.id, me.tokenHash),
    env.DB.prepare('DELETE FROM login_attempts WHERE email = ?').bind(key),
  ]).then((r) => r[1]);
  return { ok: true, signedOut: meta.changes ?? 0 };
}

// Connexion Google : on vérifie le jeton d'identité auprès de Google.
async function google(env: Env, req: Request) {
  if (!env.GOOGLE_CLIENT_ID) throw new HttpError(503, 'La connexion Google n\u2019est pas encore activée.');
  const b = await body(req);
  const credential = String(b.credential ?? '');
  const res = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential));
  if (!res.ok) throw new HttpError(401, 'Connexion Google refusée.');
  const info = await res.json<{ aud: string; sub: string; email?: string; email_verified?: string; name?: string; iss: string; exp: string }>();
  if (info.aud !== env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(info.iss)
      || Number(info.exp) * 1000 < Date.now()) throw new HttpError(401, 'Connexion Google refusée.');
  const email = info.email_verified === 'true' && info.email ? info.email.toLowerCase() : null;

  let user = await env.DB.prepare('SELECT id FROM users WHERE google_sub = ?').bind(info.sub).first<{ id: string }>();
  if (!user && email) {
    // même email déjà inscrit : on relie Google à ce compte
    user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
    if (user) await env.DB.prepare('UPDATE users SET google_sub = ? WHERE id = ?').bind(info.sub, user.id).run();
  }
  if (!user) {
    const id = crypto.randomUUID();
    let name = (info.name ?? email?.split('@')[0] ?? 'Joueur').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 16).trim() || 'Joueur';
    if (name.length < 3) name = 'Joueur';
    // nom Google réservé (« admin »…) ou pas valable : un pseudo neutre, que le joueur pourra changer
    const blocked = (n: string) => { try { cleanName(n); return false; } catch { return true; } };
    if (blocked(name)) name = 'Joueur' + Math.floor(1000 + Math.random() * 9000);
    while (await nameTaken(env, name)) name = name.slice(0, 15) + Math.floor(Math.random() * 10000);
    await env.DB.prepare('INSERT INTO users (id, email, name, google_sub, created_at, terms_version, terms_at, elo, ai_elo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, email, name, info.sub, Date.now(), cleanTerms(b.terms), Date.now(), DEFAULT_ELO, DEFAULT_ELO).run();
    await saveProfile(env, id, JSON.stringify(sanitizeGuest(b.profile as Partial<Wallet>)));
    user = { id };
    return signedIn(env, req, id, 'register');
  }
  return signedIn(env, req, user.id, 'google');
}



// ---------- Économie : toutes les modifications du portefeuille passent ici ----------
const PUZZLES = puzzlesData as { id: string; mate: number; moves: string[]; solution: string[] }[];

export async function loadWallet(env: Env, userId: string): Promise<Wallet> {
  const row = await env.DB.prepare('SELECT data FROM profiles WHERE user_id = ?').bind(userId).first<{ data: string }>();
  return adminify(env, userId, row ? { ...newWallet(), ...JSON.parse(row.data) } : newWallet());
}

// Compte du créateur (ADMIN_EMAILS) : tout débloqué, jetons et gemmes illimités.
const UNLIMITED = 999_999;
// Le créateur : un email de ADMIN_EMAILS, et seulement sur un compte Google pur
// (l'email y est vérifié par Google ; une inscription par mot de passe ne l'est pas).
type AdminCheck = { email: string | null; google_sub: string | null; pass_hash: string | null };
function isAdmin(env: Env, u: AdminCheck | null) {
  const admins = (env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean);
  return !!u?.email && !!u.google_sub && !u.pass_hash && admins.includes(u.email.toLowerCase());
}

async function adminify(env: Env, userId: string, w: Wallet): Promise<Wallet> {
  // objets réservés aux admins (le logo) : retirés des autres comptes, avatar de départ à la place
  const plain = (x: Wallet): Wallet => {
    const owned = x.owned.filter((id) => !findItem(id)?.admin);
    const av = x.equipped?.avatar;
    const equipped = av && findItem(av)?.admin ? { ...x.equipped, avatar: DEFAULT_AVATAR } : x.equipped;
    return { ...x, owned, equipped };
  };
  if (!(env.ADMIN_EMAILS ?? '').trim()) return plain(w);
  const u = await env.DB.prepare('SELECT email, google_sub, pass_hash FROM users WHERE id = ?').bind(userId).first<AdminCheck>();
  if (!isAdmin(env, u)) return plain(w);
  return { ...w, coins: UNLIMITED, gems: UNLIMITED, owned: [...new Set([...w.owned, ...ITEMS.map((i) => i.id)])] };
}

// Vérifie qu'une suite de coups est légale et renvoie l'état final
async function replay(moves: unknown, from: string[] = []) {
  if (!Array.isArray(moves) || moves.length > 600 || !moves.every((m) => typeof m === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))
    throw new HttpError(400, 'Coups invalides.');
  const rules = await engine();
  const line = [...from];
  for (const m of moves as string[]) {
    if (!rules(line).legal.includes(m)) throw new HttpError(400, 'Coup illégal.');
    line.push(m);
  }
  return { state: rules(line), line };
}

async function act(env: Env, userId: string, b: Record<string, unknown>) {
  const type = String(b.type ?? '');
  let action: Action;
  let bot: BotGame | null = null;
  switch (type) {
    case 'buy': case 'equip': action = { type, item: String(b.item ?? '') }; break;
    case 'claim': action = { type, id: String(b.id ?? '') }; break;
    case 'rush-start': case 'rush-end': case 'daily-gift': action = { type }; break;
    case 'spin': {
      // tirage au sort fait ici, jamais par le navigateur
      const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
      action = { type, paid: !!b.paid, ...pickSpin(await loadWallet(env, userId), rand) };
      break;
    }
    case 'game': {
      // le serveur rejoue la partie : seul un vrai mat compte comme victoire
      const { state, line } = await replay(b.moves);
      if (line.length < 4) throw new HttpError(400, 'Partie trop courte.');
      const color = b.color === 'b' ? 'b' : 'w';
      const ai = b.mode === 'ai';
      let win: boolean | null = false;
      // nulle acceptée par l'IA : possible après 20 coups, invérifiable ici, donc gardée sans Elo
      const agreed = ai && state.status === 'ongoing' && b.win === null && line.length >= 40;
      if (agreed) win = null;
      else if (state.status === 'checkmate') win = state.turn !== color;
      else if (state.status !== 'ongoing') win = null;
      action = { type, mode: ai ? 'ai' : 'local', level: Math.min(AI_LEVELS.length - 1, Math.max(0, Number(b.level) || 0)),
        win: ai ? win : null, helped: !!b.helped, moves: Math.ceil(line.length / 2) };
      // la même partie (mêmes coups) déjà enregistrée : pas de badge du Défi des 7 IA
      if (ai && win === true && await env.DB.prepare('SELECT 1 FROM games WHERE (white_id = ? OR black_id = ?) AND moves = ?')
        .bind(userId, userId, line.join(' ')).first()) action = { ...action, dup: true };
      if (ai) {
        // L'IA à court de temps : le serveur ne peut pas le vérifier, la partie est gardée sans Elo.
        const unproven = state.status === 'ongoing' && b.win === true;
        const reasons: Record<string, string> = { checkmate: 'échec et mat', stalemate: 'pat', fifty: 'règle des 50 coups',
          repetition: 'triple répétition', material: 'matériel insuffisant' };
        bot = { level: Math.floor(action.level), color, win: unproven ? true : win, line, rated: !unproven && !agreed && !b.helped,
          reason: reasons[state.status] ?? (agreed ? 'nulle acceptée' : b.timeout || unproven ? 'temps écoulé' : 'abandon'),
          base: Math.min(3600, Math.max(0, Math.floor(Number(b.base) || 0))), inc: Math.min(60, Math.max(0, Math.floor(Number(b.inc) || 0))) };
      }
      break;
    }
    case 'puzzle': {
      const id = String(b.id ?? '');
      const wallet0 = await loadWallet(env, userId);
      const p = PUZZLES.find((x) => x.id === id) ?? wallet0.myPuzzles?.find((x) => x.id === id);
      if (!p) throw new HttpError(404, 'Puzzle inconnu.');
      const { state, line } = await replay(b.line, p.moves);
      const attackerMoves = Math.ceil((line.length - p.moves.length) / 2);
      if (state.status !== 'checkmate' || attackerMoves > p.mate) throw new HttpError(400, 'Ce n\u2019est pas une solution.');
      action = { type, id, mate: p.mate, daily: !!b.daily, rush: !!b.rush };
      break;
    }
    case 'own-puzzle': {
      const { state, line } = await replay(b.moves);
      if (state.status !== 'checkmate' || line.length < 12) throw new HttpError(400, 'Pas un mat.');
      action = { type, moves: line };
      break;
    }
    default: throw new HttpError(400, 'Action inconnue.');
  }
  const wallet = await loadWallet(env, userId);
  const out = apply(wallet, action);
  if (out.error) throw new HttpError(400, out.error);
  await saveProfile(env, userId, JSON.stringify(out.wallet));
  const elo = bot ? await saveBotGame(env, userId, bot) : undefined;
  const spin = action.type === 'spin' ? { segment: action.segment, item: action.item, coins: action.coins } : undefined;
  return { profile: out.wallet, gain: out.gain, events: out.events, elo, spin };
}

// Profil public d'un joueur : seulement ce que tout le monde peut voir (jamais email, téléphone, date de naissance…)
async function publicProfile(env: Env, id: string) {
  if (!/^[0-9a-f-]{8,40}$/i.test(id)) throw new HttpError(404, 'Joueur introuvable.');
  const u = await env.DB.prepare(
    `SELECT u.id, u.name, u.country, u.created_at, u.elo, u.rated_games, u.games, u.wins, u.ai_elo, u.ai_games, u.ai_wins, p.data,
            c.name AS clan_name, c.tag AS clan_tag, c.color AS clan_color, c.emblem AS clan_emblem
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id
       LEFT JOIN clan_members cm ON cm.user_id = u.id LEFT JOIN clans c ON c.id = cm.clan_id WHERE u.id = ?`,
  ).bind(id).first<Record<string, unknown>>();
  if (!u) throw new HttpError(404, 'Joueur introuvable.');
  let w: Partial<Wallet> = {};
  try { w = JSON.parse(String(u.data ?? '{}')); } catch { /* profil illisible */ }
  const total = (w.progress?.total ?? {}) as Record<string, number>;
  const trophies = TROPHIES.filter((t) => (total[t.stat] ?? 0) >= t.goal).map((t) => ({ id: t.id, icon: t.icon, name: t.name }));
  const country = typeof u.country === 'string' && /^[A-Z]{2}$/.test(u.country) ? u.country : null;
  return {
    id: String(u.id), name: String(u.name), country, since: Number(u.created_at),
    avatar: avatarFor(w.equipped?.avatar, String(u.id), await adminIds(env)), frame: cosmeticId(w.equipped?.frame, 'frame-') || 'frame-aucun',
    xp: Number(w.xp ?? 0), badge: Math.min(7, (w.beaten ?? []).length), trophies,
    online: { elo: Number(u.elo), games: Number(u.games), wins: Number(u.wins), rated: Number(u.rated_games) },
    ai: { elo: Number(u.ai_elo), games: Number(u.ai_games), wins: Number(u.ai_wins) },
    clan: u.clan_tag ? { name: String(u.clan_name), tag: String(u.clan_tag), color: String(u.clan_color), emblem: String(u.clan_emblem) } : null,
  };
}

// Partie contre l'IA : l'historique la garde et l'Elo bouge (Facile 400, Moyen 800, Difficile 1200, Expert 1600).
// Avec un conseil ou une annulation, elle ne compte pas pour l'Elo.
interface BotGame { level: number; color: 'w' | 'b'; win: boolean | null; line: string[]; rated: boolean; reason: string; base: number; inc: number }
async function saveBotGame(env: Env, userId: string, g: BotGame) {
  const moves = g.line.join(' ');
  // classement IA, séparé du classement en ligne
  const me = (await env.DB.prepare('SELECT ai_elo AS elo, ai_rated_games AS rated_games, placement_elo FROM users WHERE id = ?').bind(userId).first<{ elo: number; rated_games: number; placement_elo: number | null }>())!;
  let rated = g.rated;
  // la même partie renvoyée une deuxième fois ne rapporte rien
  if (rated && g.win !== false && await env.DB.prepare('SELECT 1 FROM games WHERE (white_id = ? OR black_id = ?) AND moves = ?')
    .bind(userId, userId, moves).first()) rated = false;
  const elo = rated ? newElo(me.elo, kGames(me.rated_games, me.placement_elo !== null), BOT_ELO[g.level], scoreOf(g.win)) : me.elo;
  const delta = elo - me.elo;
  const white = g.color === 'w';
  const result = g.win === null ? '1/2-1/2' : g.win === white ? '1-0' : '0-1';
  const col = g.win === null ? 'draws' : g.win ? 'wins' : 'losses';
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(`UPDATE users SET ai_elo = ?, ai_rated_games = ai_rated_games + ?, ai_games = ai_games + 1, ai_${col} = ai_${col} + 1 WHERE id = ?`)
      .bind(elo, rated ? 1 : 0, userId),
    env.DB.prepare('INSERT INTO games (id, white_id, black_id, result, reason, moves, rated, base, inc, white_delta, black_delta, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), white ? userId : botId(g.level), white ? botId(g.level) : userId, result, g.reason, moves,
        rated ? 1 : 0, g.base, g.inc, white ? delta : 0, white ? 0 : delta, now, now),
  ]);
  await clanPointsForAi(env, userId, g.level, g.win, rated);
  return { elo, delta, rated };
}

// Niveau choisi après coup (compte Google, ancien compte) : une seule fois, avant la première partie classée.
async function chooseLevel(env: Env, userId: string, v: unknown) {
  const level = cleanLevel(v);
  if (level === null) throw new HttpError(400, 'Niveau inconnu.');
  const { meta } = await env.DB.prepare('UPDATE users SET elo = ?, level = ? WHERE id = ? AND level IS NULL AND rated_games = 0')
    .bind(level, level, userId).run();
  if (!meta.changes) throw new HttpError(409, 'Ton niveau est déjà fixé : ton Elo évolue maintenant avec tes parties.');
  return account(env, userId);
}

// Test de niveau : le serveur recorrige les 10 réponses avec shared/placement.ts. L'Elo trouvé devient l'Elo de départ
// de chaque classement (en ligne, contre l'IA) où le joueur n'a encore aucune partie classée. Une seule fois.
async function placement(env: Env, userId: string, b: Record<string, unknown>) {
  const result = gradePlacement(b.answers);
  if (!result) throw new HttpError(400, 'Réponses du test de niveau invalides.');
  const { meta } = await env.DB.prepare(
    `UPDATE users SET placement_elo = ?, elo = CASE WHEN rated_games = 0 THEN ? ELSE elo END,
            ai_elo = CASE WHEN ai_rated_games = 0 THEN ? ELSE ai_elo END
     WHERE id = ? AND placement_elo IS NULL`,
  ).bind(result.elo, result.elo, result.elo, userId).run();
  if (!meta.changes) throw new HttpError(409, 'Tu as déjà fait le test de niveau.');
  return { ...(await account(env, userId)), placement: result };
}

// Récompense d'une partie en ligne, donnée par le serveur lui-même
export async function rewardOnline(env: Env, userId: string, rated: boolean, win: boolean | null, moves: number) {
  const out = apply(await loadWallet(env, userId), { type: 'online', rated, win, moves });
  await saveProfile(env, userId, JSON.stringify(out.wallet));
}

// ---------- En ligne : joueur, classement, amis ----------
const cosmeticId = (v: unknown, prefix: string) => (typeof v === 'string' && /^[a-z0-9-]{3,40}$/.test(v) && v.startsWith(prefix) ? v : '');

async function playerOf(env: Env, userId: string): Promise<Player> {
  const row = await env.DB.prepare(
    "SELECT u.id, u.name, u.elo, json_extract(p.data, '$.equipped.avatar') AS avatar, json_extract(p.data, '$.equipped.frame') AS frame FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = ?",
  ).bind(userId).first<{ id: string; name: string; elo: number; avatar: string | null; frame: string | null }>();
  const admins = await adminIds(env);
  return { id: row!.id, name: row!.name, elo: row!.elo,
    avatar: avatarFor(row!.avatar, row!.id, admins), frame: cosmeticId(row!.frame, 'frame-') || 'frame-aucun' };
}

// Deux classements : 'online' (elo, rated_games, games, wins) et 'ai' (mêmes colonnes préfixées ai_)
async function leaderboard(env: Env, me: string | null, mode: 'ai' | 'online') {
  const c = mode === 'ai' ? 'ai_' : '';
  const top = await env.DB.prepare(
    `SELECT u.id, u.name, u.${c}elo AS elo, u.${c}rated_games AS rated_games, u.${c}games AS games, u.${c}wins AS wins,
            json_extract(p.data, '$.equipped.avatar') AS avatar, json_extract(p.data, '$.equipped.frame') AS frame,
            COALESCE(json_array_length(json_extract(p.data, '$.beaten')), 0) AS badge, c.tag AS clan_tag, c.color AS clan_color
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id
       LEFT JOIN clan_members cm ON cm.user_id = u.id LEFT JOIN clans c ON c.id = cm.clan_id WHERE u.${c}rated_games > 0 ORDER BY u.${c}elo DESC, u.${c}rated_games DESC LIMIT 50`,
  ).all<{ id: string; name: string; elo: number; games: number; wins: number; avatar: string | null; frame: string | null; badge: number; clan_tag: string | null; clan_color: string | null }>();
  const admins = await adminIds(env);
  const rows = top.results.map((r, i) => ({ rank: i + 1, id: r.id, name: r.name, elo: r.elo, games: r.games, wins: r.wins, badge: Math.min(7, r.badge || 0),
    clan: r.clan_tag ? { tag: r.clan_tag, color: r.clan_color } : null,
    avatar: avatarFor(r.avatar, r.id, admins), frame: cosmeticId(r.frame, 'frame-') || 'frame-aucun' }));
  let mine = null;
  if (me) {
    const u = await env.DB.prepare(`SELECT ${c}elo AS elo, ${c}rated_games AS games FROM users WHERE id = ?`).bind(me).first<{ elo: number; games: number }>();
    if (u && u.games > 0) {
      const { n } = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE ${c}rated_games > 0 AND ${c}elo > ?`).bind(u.elo).first<{ n: number }>())!;
      mine = { rank: n + 1, elo: u.elo, games: u.games };
    }
  }
  return { mode, top: rows, me: mine };
}

async function friendsList(env: Env, me: string) {
  const rows = await env.DB.prepare(
    `SELECT f.status, f.user_id, f.friend_id, u.id, u.name, u.elo,
            json_extract(p.data, '$.equipped.avatar') AS avatar, json_extract(p.data, '$.equipped.frame') AS frame
       FROM friends f JOIN users u ON u.id = CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END
       LEFT JOIN profiles p ON p.user_id = u.id
      WHERE (f.user_id = ? AND f.status = 'accepted') OR (f.status = 'pending' AND (f.user_id = ? OR f.friend_id = ?))`,
  ).bind(me, me, me, me).all<{ status: string; user_id: string; friend_id: string; id: string; name: string; elo: number; avatar: string | null; frame: string | null }>();
  const admins = await adminIds(env);
  const card = (r: (typeof rows.results)[number]) => ({ id: r.id, name: r.name, elo: r.elo,
    avatar: avatarFor(r.avatar, r.id, admins), frame: cosmeticId(r.frame, 'frame-') || 'frame-aucun' });
  const friends = rows.results.filter((r) => r.status === 'accepted').map(card);
  const lobby = env.LOBBY.get(env.LOBBY.idFromName('main'));
  const online: string[] = friends.length
    ? await (await lobby.fetch('https://lobby/online', { method: 'POST', body: JSON.stringify(friends.map((f) => f.id)) })).json()
    : [];
  return {
    friends: friends.map((f) => ({ ...f, online: online.includes(f.id) })).sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name)),
    incoming: rows.results.filter((r) => r.status === 'pending' && r.friend_id === me).map(card),
    outgoing: rows.results.filter((r) => r.status === 'pending' && r.user_id === me).map(card),
  };
}

async function notify(env: Env, to: string, msg: unknown) {
  const lobby = env.LOBBY.get(env.LOBBY.idFromName('main'));
  await lobby.fetch('https://lobby/notify', { method: 'POST', body: JSON.stringify({ to, msg }) });
}

async function addFriend(env: Env, me: { id: string; name: string }, req: Request) {
  const name = String((await body(req)).name ?? '').trim();
  const other = await env.DB.prepare('SELECT id FROM users WHERE name = ? COLLATE NOCASE').bind(name).first<{ id: string }>();
  if (!other) throw new HttpError(404, 'Aucun joueur avec ce pseudo.');
  if (other.id === me.id) throw new HttpError(400, 'C\u2019est ton propre pseudo !');
  if (await blockedEither(env, me.id, other.id)) throw new HttpError(403, 'Impossible d\u2019ajouter ce joueur.');
  const existing = await env.DB.prepare('SELECT user_id, status FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)')
    .bind(me.id, other.id, other.id, me.id).all<{ user_id: string; status: string }>();
  if (existing.results.some((r) => r.status === 'accepted')) throw new HttpError(409, 'Vous êtes déjà amis.');
  if (existing.results.some((r) => r.user_id === me.id)) throw new HttpError(409, 'Demande déjà envoyée.');
  if (existing.results.some((r) => r.user_id === other.id)) return acceptFriend(env, me, other.id);   // il m'avait déjà demandé
  await env.DB.prepare("INSERT INTO friends (user_id, friend_id, status, created_at) VALUES (?, ?, 'pending', ?)")
    .bind(me.id, other.id, Date.now()).run();
  await notify(env, other.id, { t: 'friend-request', from: me.name });
  return friendsList(env, me.id);
}

async function acceptFriend(env: Env, me: { id: string; name: string }, otherId: string) {
  const pending = await env.DB.prepare("SELECT 1 FROM friends WHERE user_id = ? AND friend_id = ? AND status = 'pending'")
    .bind(otherId, me.id).first();
  if (!pending) throw new HttpError(404, 'Demande introuvable.');
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("UPDATE friends SET status = 'accepted' WHERE user_id = ? AND friend_id = ?").bind(otherId, me.id),
    env.DB.prepare("INSERT OR REPLACE INTO friends (user_id, friend_id, status, created_at) VALUES (?, ?, 'accepted', ?)").bind(me.id, otherId, now),
  ]);
  await notify(env, otherId, { t: 'friend-accepted', by: me.name });
  return friendsList(env, me.id);
}

async function removeFriend(env: Env, me: string, otherId: string) {
  await env.DB.prepare('DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)')
    .bind(me, otherId, otherId, me).run();
  return friendsList(env, me);
}

async function recentGames(env: Env, me: string) {
  const rows = await env.DB.prepare(
    `SELECT g.id, g.result, g.reason, g.rated, g.base, g.inc, g.white_delta, g.black_delta, g.ended_at, g.white_id, g.black_id,
            w.name AS white, b.name AS black, length(g.moves) - length(replace(g.moves, ' ', '')) + 1 AS plies
       FROM games g LEFT JOIN users w ON w.id = g.white_id LEFT JOIN users b ON b.id = g.black_id
      WHERE g.white_id = ? OR g.black_id = ? ORDER BY g.ended_at DESC LIMIT 50`,
  ).bind(me, me).all<{ white_id: string; black_id: string; rated: number; white_delta: number; black_delta: number }>();
  // Elo après chaque partie : on part de l'Elo actuel et on remonte le temps
  const now = (await env.DB.prepare('SELECT elo, ai_elo FROM users WHERE id = ?').bind(me).first<{ elo: number; ai_elo: number }>())!;
  const running = { online: now.elo, ai: now.ai_elo };
  return rows.results.map((g) => {
    const kind = botLevel(g.white_id) !== null || botLevel(g.black_id) !== null ? 'ai' : 'online';
    const after = running[kind];
    running[kind] -= g.white_id === me ? g.white_delta : g.black_delta;
    return { ...g, kind, elo_after: after };
  });
}

function socket(env: Env, ns: DurableObjectNamespace, name: string, req: Request, player: Player) {
  const headers = new Headers(req.headers);
  headers.set('X-Player', JSON.stringify(player));
  return ns.get(ns.idFromName(name)).fetch(new Request(req.url, { headers }));
}

// ---------- Coach IA (Workers AI) ----------
const COACH_PER_DAY = 30;
const COACH_MODELS = ['@cf/zai-org/glm-4.7-flash', '@cf/meta/llama-3.1-8b-instruct-fast'];
const COACH_LANG: Record<string, string> = {
  fr: 'Réponds en français simple.',
  en: 'Answer in simple English.',
  ar: 'أجب بالدارجة المغربية مكتوبة بالحروف العربية، بجمل بسيطة.',
};
async function coach(env: Env, userId: string, b: Record<string, unknown>) {
  if (!env.AI) throw new HttpError(503, 'Le coach IA n\u2019est pas disponible pour le moment.');
  const question = String(b.question ?? '').trim().slice(0, 300);
  if (question.length < 2) throw new HttpError(400, 'Pose ta question au coach.');
  const context = String(b.context ?? '').slice(0, 4000);
  const lang = COACH_LANG[String(b.lang ?? 'fr')] ? String(b.lang) : 'fr';
  const history = (Array.isArray(b.history) ? b.history : []).slice(-6)
    .filter((m): m is { role: string; content: string } => !!m && typeof m === 'object' && typeof (m as { content?: unknown }).content === 'string')
    .map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content.slice(0, 600) }));
  // limite gratuite : COACH_PER_DAY questions par jour
  const day = new Date().toISOString().slice(0, 10);
  const used = await env.DB.prepare('INSERT INTO coach_usage (user_id, day, n) VALUES (?, ?, 1) ON CONFLICT(user_id, day) DO UPDATE SET n = n + 1 RETURNING n')
    .bind(userId, day).first<{ n: number }>();
  if ((used?.n ?? 0) > COACH_PER_DAY) throw new HttpError(429, `Le coach a déjà répondu à ${COACH_PER_DAY} questions aujourd\u2019hui. Reviens demain !`);
  const lvl = await env.DB.prepare('SELECT ai_elo, ai_rated_games, placement_elo FROM users WHERE id = ?').bind(userId)
    .first<{ ai_elo: number; ai_rated_games: number; placement_elo: number | null }>();
  const known = lvl && (lvl.ai_rated_games > 0 || lvl.placement_elo !== null);
  const system = [
    'Tu es « Coach Blitzbah », le coach d\u2019échecs bienveillant du jeu Blitzbah, pour des joueurs débutants à intermédiaires.',
    COACH_LANG[lang],
    known ? `Le joueur a environ ${lvl!.ai_elo} Elo : adapte tes mots et tes conseils à ce niveau (moins de 900 : très simple ; plus de 1500 : tu peux parler de plans).` : '',
    'Appuie-toi seulement sur les données de la partie ci-dessous (coups, analyse du moteur, meilleurs coups). N\u2019invente pas de variantes ni de coups.',
    'Explique les idées (développement, sécurité du roi, pièces en prise, centre, finales) avec des phrases courtes. 6 phrases maximum.',
    'Si la question n\u2019a rien à voir avec les échecs ou la partie, ramène gentiment la discussion vers les échecs.',
    '', 'Données de la partie :', context || '(aucune donnée)',
  ].join('\n');
  const messages = [{ role: 'system', content: system }, ...history, { role: 'user', content: question }];
  for (const model of COACH_MODELS) {
    try {
      const out = await env.AI.run(model as Parameters<Ai['run']>[0], { messages, max_tokens: 450 } as never) as
        { response?: string; choices?: { message?: { content?: string } }[] };
      const answer = (out.response ?? out.choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      if (answer) return { answer: answer.slice(0, 2000) };
    } catch (e) { console.error('coach', model, e); }
  }
  throw new HttpError(503, 'Le coach IA ne répond pas pour le moment. Réessaie dans un instant.');
}

// ---------- Admin : qui est connecté ----------
const LOGINS_DAYS = 30;
async function adminConnexions(env: Env) {
  const now = Date.now();
  const lobby = env.LOBBY.get(env.LOBBY.idFromName('main'));
  const inLobby: { id: string; since: number }[] = await (await lobby.fetch('https://lobby/online-all')).json();
  const since = new Map(inLobby.map((o) => [o.id, o.since]));
  const players = (await env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.google_sub IS NOT NULL AS google, u.created_at, u.last_seen, u.elo, u.ai_elo, u.games + u.ai_games AS games, p.data
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id ORDER BY COALESCE(u.last_seen, u.created_at) DESC LIMIT 500`,
  ).all<{ id: string; name: string; email: string | null; google: number; created_at: number; last_seen: number | null; elo: number; ai_elo: number; games: number; data: string | null }>()).results
    .map(({ data, ...u }) => {
      let avatar = '';
      try { avatar = (JSON.parse(data ?? '{}') as Wallet).equipped?.avatar ?? ''; } catch { /* profil illisible */ }
      // en ligne : le site est ouvert (salon) ou une requête il y a moins de 2 minutes
      const online = since.has(u.id) || (!!u.last_seen && now - u.last_seen < 120_000);
      return { ...u, google: !!u.google, avatar, online, onlineSince: since.get(u.id) ?? null };
    });
  const logins = (await env.DB.prepare(
    'SELECT l.at, l.method, u.id, u.name FROM logins l JOIN users u ON u.id = l.user_id ORDER BY l.at DESC LIMIT 100',
  ).all<{ at: number; method: string; id: string; name: string }>()).results;
  const day = now - 86400_000, week = now - 7 * 86400_000;
  return {
    now,
    counts: {
      total: players.length,
      online: players.filter((p) => p.online).length,
      today: players.filter((p) => (p.last_seen ?? 0) > day).length,
      week: players.filter((p) => (p.last_seen ?? 0) > week).length,
      newToday: players.filter((p) => p.created_at > day).length,
    },
    players, logins,
  };
}

async function route(env: Env, req: Request, path: string) {
  const m = req.method;
  if (m === 'GET' && path === '/api/health') return { ok: true, google: !!env.GOOGLE_CLIENT_ID };
  if (m === 'POST' && path === '/api/register') return register(env, req);
  if (m === 'POST' && path === '/api/login') return login(env, req);
  if (m === 'POST' && path === '/api/google') return google(env, req);
  if (m === 'GET' && path === '/api/name-check') return checkName(env, new URL(req.url).searchParams.get('name') ?? '');

  if (m === 'GET' && path === '/api/leaderboard') {
    let meId: string | null = null;
    try { meId = (await currentUser(env, req)).id; } catch { /* visiteur */ }
    return leaderboard(env, meId, new URL(req.url).searchParams.get('mode') === 'ai' ? 'ai' : 'online');
  }

  if (m === 'GET' && path.startsWith('/api/players/')) return publicProfile(env, decodeURIComponent(path.slice('/api/players/'.length)));

  if (m === 'GET' && path === '/api/clans/ranking') {
    let meId: string | null = null;
    try { meId = (await currentUser(env, req)).id; } catch { /* visiteur */ }
    return clanRanking(env, meId);
  }

  // Déconnexion : marche même si la session a déjà expiré, et efface toujours le cookie.
  if (m === 'POST' && path === '/api/logout') {
    const { token } = readToken(req);
    if (/^[0-9a-f]{64}$/.test(token))
      await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return new WithCookie({ ok: true }, sessionCookie(req, '', 0));
  }

  const me = await currentUser(env, req);
  if (m === 'GET' && path === '/api/me') return new WithCookie(await account(env, me.id), await renewSession(env, req, me));
  if (m === 'POST' && path === '/api/ws-ticket') return createWsTicket(env, me.id);
  if (m === 'POST' && path === '/api/games/code') return { code: newCode() };
  if (m === 'GET' && path === '/api/games') return recentGames(env, me.id);
  if (m === 'GET' && path === '/api/admin/connexions') {
    if (!isAdmin(env, me)) throw new HttpError(403, 'Réservé au créateur du jeu.');
    return adminConnexions(env);
  }
  if (m === 'GET' && path === '/api/friends') return friendsList(env, me.id);
  if (m === 'POST' && path === '/api/friends') return addFriend(env, me, req);
  if (m === 'POST' && path === '/api/friends/accept') return acceptFriend(env, me, String((await body(req)).id ?? ''));
  if (m === 'DELETE' && path.startsWith('/api/friends/')) return removeFriend(env, me.id, path.slice('/api/friends/'.length));
  if (m === 'POST' && path === '/api/act') return act(env, me.id, await body(req));
  // chat, blocages, signalements
  if (m === 'GET' && path === '/api/chat') return chatOverview(env, me.id);
  if (m === 'GET' && path === '/api/chat/messages') {
    const q = new URL(req.url).searchParams;
    return chatMessages(env, me.id, q.get('with'), Math.max(0, Number(q.get('before')) || 0));
  }
  if (m === 'POST' && path === '/api/chat/messages') return chatSend(env, me, await body(req));
  if (m === 'POST' && path === '/api/chat/read') return chatRead(env, me.id, (await body(req)).with);
  if (m === 'POST' && path === '/api/block') return block(env, me.id, (await body(req)).id);
  if (m === 'DELETE' && path.startsWith('/api/block/')) return unblock(env, me.id, path.slice('/api/block/'.length));
  if (m === 'POST' && path === '/api/report') return report(env, me.id, await body(req));
  // clans
  if (m === 'GET' && path === '/api/clans') return clanSearch(env, new URL(req.url).searchParams.get('q') ?? '');
  if (m === 'GET' && path === '/api/clans/mine') return clanMine(env, me.id);
  if (m === 'POST' && path === '/api/clans') return clanCreate(env, me, await body(req));
  if (m === 'PUT' && path === '/api/clans/mine') return clanUpdate(env, me, await body(req));
  if (m === 'POST' && path === '/api/clans/join') return clanJoin(env, me, await body(req));
  if (m === 'POST' && path === '/api/clans/leave') return clanLeave(env, me);
  if (m === 'POST' && path === '/api/clans/kick') return clanKick(env, me, (await body(req)).id);
  if (m === 'POST' && path === '/api/clans/promote') return clanPromote(env, me, (await body(req)).id);
  if (m === 'GET' && path === '/api/admin/reports') {
    if (!isAdmin(env, me)) throw new HttpError(403, 'Réservé au créateur du jeu.');
    return adminReports(env);
  }
  if (m === 'POST' && path.startsWith('/api/admin/reports/')) {
    if (!isAdmin(env, me)) throw new HttpError(403, 'Réservé au créateur du jeu.');
    return adminReportAction(env, Number(path.slice('/api/admin/reports/'.length)), (await body(req)).action);
  }
  if (m === 'POST' && path === '/api/coach') return coach(env, me.id, await body(req));
  if (m === 'PUT' && path === '/api/password') return changePassword(env, req, me);
  if (m === 'PUT' && path === '/api/level') return chooseLevel(env, me.id, (await body(req)).level);
  if (m === 'POST' && path === '/api/placement') return placement(env, me.id, await body(req));
  if (m === 'PUT' && path === '/api/details') {
    const b = await body(req);
    const text = (v: unknown, max: number) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max) || null;
    const gender = ['f', 'm', 'x'].includes(String(b.gender)) ? String(b.gender) : null;
    let birthday = String(b.birthday ?? '') || null;
    if (birthday) {
      const d = new Date(birthday + 'T00:00:00Z');
      const age = (Date.now() - d.getTime()) / (365.25 * 86400000);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || isNaN(age) || age > 110) throw new HttpError(400, 'Date de naissance invalide.');
      if (age < 13) throw new HttpError(400, 'Blitzbah est réservé aux 13 ans et plus.');
    } else birthday = null;
    const phone = text(b.phone, 20);
    if (phone && !/^\+?[0-9 ().-]{6,20}$/.test(phone)) throw new HttpError(400, 'Numéro de téléphone invalide.');
    // pays : code ISO à deux lettres (affiché avec son drapeau sur le profil public)
    const country = /^[A-Z]{2}$/.test(String(b.country ?? '')) ? String(b.country) : text(b.country, 40);
    await env.DB.prepare('UPDATE users SET first_name = ?, gender = ?, birthday = ?, country = ?, city = ?, phone = ?, contact_ok = ?, bio = ? WHERE id = ?')
      .bind(text(b.firstName, 40), gender, birthday, country, text(b.city, 40), phone, b.contactOk ? 1 : 0, text(b.bio, 160), me.id).run();
    return account(env, me.id);
  }
  if (m === 'PUT' && path === '/api/name') {
    const name = cleanName((await body(req)).name);
    if (name.toLowerCase() !== me.name.toLowerCase() && await nameTaken(env, name)) throw new HttpError(409, 'Ce pseudo est déjà pris.');
    await env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, me.id).run()
      .catch((e) => { throw isNameClash(e) ? new HttpError(409, 'Ce pseudo est déjà pris.') : e; });
    return account(env, me.id);
  }
  throw new HttpError(404, 'Introuvable.');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin);
    const cors: Record<string, string> = allowed ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    } : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: cors });

    const path = new URL(req.url).pathname;
    // Connexions temps réel (WebSocket) : salon et parties
    if (req.headers.get('Upgrade') === 'websocket') {
      if (origin && !allowed) return new Response('Origine refusée', { status: 403 });
      try {
        const url = new URL(req.url);
        const ticket = url.searchParams.get('ticket');
        url.searchParams.delete('ticket');
        const me = ticket ? await userFromWsTicket(env, ticket) : await currentUser(env, req);
        const player = await playerOf(env, me.id);
        if (path === '/api/lobby') return socket(env, env.LOBBY, 'main', new Request(url, req), player);
        const m = path.match(/^\/api\/play\/([A-Z0-9]{6})$/);
        if (m) {
          url.searchParams.set('code', m[1]);
          return socket(env, env.ROOM, m[1], new Request(url, req), player);
        }
        return new Response('Introuvable', { status: 404 });
      } catch (e) {
        return new Response(e instanceof HttpError ? e.message : 'Erreur', { status: e instanceof HttpError ? e.status : 500 });
      }
    }
    // Avec un cookie, on refuse les requêtes qui modifient quelque chose depuis un autre site.
    if (req.method !== 'GET' && origin && !allowed)
      return Response.json({ error: 'Origine refusée.' }, { status: 403 });
    try {
      const out = await route(env, req, path);
      if (out instanceof WithCookie) {
        const headers = new Headers(cors);
        if (out.cookie) headers.append('Set-Cookie', out.cookie);
        headers.set('Cache-Control', 'no-store');
        return Response.json(out.data, { headers });
      }
      return Response.json(out, { headers: cors });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      const error = e instanceof HttpError ? e.message : 'Erreur du serveur.';
      if (status === 500) console.error(e);
      return Response.json({ error }, { status, headers: cors });
    }
  },
};
