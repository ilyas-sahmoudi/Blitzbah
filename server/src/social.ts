// Chat entre amis, clans (chat, membres, points, classement), blocages et signalements.
import type { Env } from './index';
import { HttpError } from './http';
import { cleanChat } from './filter';
import { adminIds, avatarFor } from './cosmetics';

const DAY = 86400_000;
const KEEP_DAYS = 90;              // les messages sont effacés après 90 jours
const MAX_LEN = 300;
const PER_DAY = 400;               // messages par joueur et par jour
const MIN_GAP = 1000;              // au moins 1 s entre deux messages
const PAGE = 50;
export const CLAN_MAX = 30;
const REPORTS_PER_DAY = 20;
const AI_POINTS_PER_DAY = 5;

export const CLAN_EMBLEMS = ['♞', '♜', '♛', '♚', '♝', '♟', '🦁', '🦅', '🐺', '🐉', '⚔️', '🛡️', '👑', '🔥', '⭐', '🌙', '🌊', '⚡', '🏰', '🎯'];
export const CLAN_COLORS = ['#f5c542', '#e05252', '#4fa3e0', '#4cc38a', '#a970ff', '#ff8c42', '#e8649a', '#dfe3ea'];
const REASONS = ['insultes', 'harcelement', 'arnaque', 'triche', 'autre'];

type Me = { id: string; name: string };
type Row = Record<string, unknown>;

const dmChannel = (a: string, b: string) => 'dm:' + [a, b].sort().join(':');
const clanChannel = (clanId: string) => 'clan:' + clanId;
const cosmetic = (v: unknown, prefix: string, fallback: string) =>
  (typeof v === 'string' && /^[a-z0-9-]{3,40}$/.test(v) && v.startsWith(prefix) ? v : fallback);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newClanCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');

async function notifyMany(env: Env, to: string[], msg: unknown) {
  if (!to.length) return;
  const lobby = env.LOBBY.get(env.LOBBY.idFromName('main'));
  await lobby.fetch('https://lobby/notify-many', { method: 'POST', body: JSON.stringify({ to, msg }) });
}

async function isFriend(env: Env, a: string, b: string) {
  return !!await env.DB.prepare("SELECT 1 FROM friends WHERE user_id = ? AND friend_id = ? AND status = 'accepted'").bind(a, b).first();
}
export async function blockedEither(env: Env, a: string, b: string) {
  return !!await env.DB.prepare('SELECT 1 FROM blocks WHERE (user_id = ? AND blocked_id = ?) OR (user_id = ? AND blocked_id = ?)')
    .bind(a, b, b, a).first();
}

interface ClanRow { id: string; name: string; tag: string; emblem: string; color: string; description: string | null; open: number; code: string; points: number; created_at: number }
async function clanOf(env: Env, userId: string) {
  return env.DB.prepare('SELECT c.*, m.role FROM clan_members m JOIN clans c ON c.id = m.clan_id WHERE m.user_id = ?')
    .bind(userId).first<ClanRow & { role: 'chef' | 'membre' }>();
}
async function clanMemberIds(env: Env, clanId: string) {
  return (await env.DB.prepare('SELECT user_id FROM clan_members WHERE clan_id = ?').bind(clanId).all<{ user_id: string }>()).results.map((r) => r.user_id);
}

// ---------- Chat ----------
// Qui je peux lire / à qui j'écris : 'clan' ou l'id d'un ami
async function channelFor(env: Env, me: string, target: unknown, writing: boolean) {
  const t = String(target ?? '');
  if (t === 'clan') {
    const clan = await clanOf(env, me);
    if (!clan) throw new HttpError(403, 'Tu n\u2019es dans aucun clan.');
    return { channel: clanChannel(clan.id), clanId: clan.id, friendId: null as string | null };
  }
  if (!/^[0-9a-f-]{8,40}$/i.test(t)) throw new HttpError(400, 'Conversation inconnue.');
  if (!await isFriend(env, me, t)) throw new HttpError(403, 'Tu peux écrire seulement à tes amis.');
  if (writing && await blockedEither(env, me, t)) throw new HttpError(403, 'Ce joueur ne peut pas recevoir tes messages.');
  return { channel: dmChannel(me, t), clanId: null as string | null, friendId: t };
}

const messageOut = (admins: Set<string>) => (r: Row) => ({
  id: Number(r.id), text: String(r.body), at: Number(r.created_at),
  from: { id: String(r.sender_id), name: String(r.name), avatar: avatarFor(r.avatar, String(r.sender_id), admins), frame: cosmetic(r.frame, 'frame-', 'frame-aucun') },
});
const MESSAGE_COLS = `m.id, m.sender_id, m.body, m.created_at, u.name,
  json_extract(p.data, '$.equipped.avatar') AS avatar, json_extract(p.data, '$.equipped.frame') AS frame`;

async function markRead(env: Env, me: string, channel: string, lastId?: number) {
  const id = lastId ?? (await env.DB.prepare('SELECT MAX(id) AS id FROM messages WHERE channel = ?').bind(channel).first<{ id: number | null }>())?.id;
  if (!id) return;
  await env.DB.prepare('INSERT INTO chat_reads (user_id, channel, last_id) VALUES (?, ?, ?) ON CONFLICT(user_id, channel) DO UPDATE SET last_id = MAX(last_id, excluded.last_id)')
    .bind(me, channel, id).run();
}

// Vue d'ensemble : dernier message et nombre de non-lus de chaque conversation
export async function chatOverview(env: Env, me: string) {
  const clan = await clanOf(env, me);
  const rows = (await env.DB.prepare(
    `SELECT x.channel, x.unread, m.id, m.body, m.sender_id, m.created_at FROM (
       SELECT m.channel, MAX(m.id) AS last_id,
              SUM(CASE WHEN m.id > COALESCE(r.last_id, 0) AND m.sender_id != ?1
                        AND m.sender_id NOT IN (SELECT blocked_id FROM blocks WHERE user_id = ?1) THEN 1 ELSE 0 END) AS unread
         FROM messages m LEFT JOIN chat_reads r ON r.user_id = ?1 AND r.channel = m.channel
        WHERE m.hidden = 0 AND (m.channel LIKE 'dm:' || ?1 || ':%' OR m.channel LIKE 'dm:%:' || ?1 OR m.channel = ?2)
        GROUP BY m.channel) x JOIN messages m ON m.id = x.last_id`,
  ).bind(me, clan ? clanChannel(clan.id) : '-').all<{ channel: string; unread: number; id: number; body: string; sender_id: string; created_at: number }>()).results;
  const last = (r: (typeof rows)[number]) => ({ text: r.body, at: r.created_at, mine: r.sender_id === me });
  const dms = rows.filter((r) => r.channel.startsWith('dm:')).map((r) => ({
    friendId: r.channel.slice(3).split(':').find((id) => id !== me) ?? '', unread: r.unread, last: last(r),
  }));
  const c = clan ? rows.find((r) => r.channel === clanChannel(clan.id)) : undefined;
  const blocked = (await env.DB.prepare('SELECT u.id, u.name FROM blocks b JOIN users u ON u.id = b.blocked_id WHERE b.user_id = ? ORDER BY b.created_at DESC')
    .bind(me).all<{ id: string; name: string }>()).results;
  return {
    dms,
    clan: clan ? { id: clan.id, name: clan.name, tag: clan.tag, emblem: clan.emblem, color: clan.color, unread: c?.unread ?? 0, last: c ? last(c) : null } : null,
    blocked,
  };
}

export async function chatMessages(env: Env, me: string, target: string | null, before: number) {
  const { channel } = await channelFor(env, me, target, false);
  const rows = (await env.DB.prepare(
    `SELECT ${MESSAGE_COLS} FROM messages m JOIN users u ON u.id = m.sender_id LEFT JOIN profiles p ON p.user_id = u.id
      WHERE m.channel = ? AND m.hidden = 0 AND (? = 0 OR m.id < ?)
        AND m.sender_id NOT IN (SELECT blocked_id FROM blocks WHERE user_id = ?)
      ORDER BY m.id DESC LIMIT ${PAGE}`,
  ).bind(channel, before, before, me).all<Row>()).results;
  if (!before) await markRead(env, me, channel);
  return { messages: rows.reverse().map(messageOut(await adminIds(env))), more: rows.length === PAGE };
}

export async function chatSend(env: Env, me: Me, b: Record<string, unknown>) {
  const now = Date.now();
  const u = await env.DB.prepare('SELECT chat_muted_until FROM users WHERE id = ?').bind(me.id).first<{ chat_muted_until: number | null }>();
  if (u?.chat_muted_until && u.chat_muted_until > now)
    throw new HttpError(403, `Ton chat est coupé jusqu\u2019au ${new Date(u.chat_muted_until).toLocaleDateString('fr-FR')} après des signalements.`);
  const { channel, clanId, friendId } = await channelFor(env, me.id, b.with, true);
  const { text } = cleanChat(b.text, MAX_LEN);
  if (!text) throw new HttpError(400, 'Message vide.');
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n, MAX(created_at) AS last FROM messages WHERE sender_id = ? AND created_at > ?')
    .bind(me.id, now - DAY).first<{ n: number; last: number | null }>();
  if (recent?.last && now - recent.last < MIN_GAP) throw new HttpError(429, 'Doucement ! Attends une seconde entre deux messages.');
  if ((recent?.n ?? 0) >= PER_DAY) throw new HttpError(429, 'Tu as envoyé beaucoup de messages aujourd\u2019hui. Reviens demain !');
  const row = await env.DB.prepare('INSERT INTO messages (channel, sender_id, body, created_at) VALUES (?, ?, ?, ?) RETURNING id')
    .bind(channel, me.id, text, now).first<{ id: number }>();
  const msg = (await env.DB.prepare(`SELECT ${MESSAGE_COLS} FROM messages m JOIN users u ON u.id = m.sender_id LEFT JOIN profiles p ON p.user_id = u.id WHERE m.id = ?`)
    .bind(row!.id).first<Row>())!;
  const out = messageOut(await adminIds(env))(msg);
  await markRead(env, me.id, channel, out.id);
  if (friendId) await notifyMany(env, [friendId], { t: 'chat', with: me.id, message: out });
  if (clanId) await notifyMany(env, (await clanMemberIds(env, clanId)).filter((id) => id !== me.id), { t: 'chat', with: 'clan', message: out });
  // de temps en temps : on efface les vieux messages
  if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM messages WHERE created_at < ?').bind(now - KEEP_DAYS * DAY).run();
  return { message: out };
}

export async function chatRead(env: Env, me: string, target: unknown) {
  const { channel } = await channelFor(env, me, target, false);
  await markRead(env, me, channel);
  return { ok: true };
}

// ---------- Blocages et signalements ----------
export async function block(env: Env, me: string, other: unknown) {
  const id = String(other ?? '');
  if (id === me) throw new HttpError(400, 'Tu ne peux pas te bloquer toi-même.');
  if (!await env.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first()) throw new HttpError(404, 'Joueur introuvable.');
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO blocks (user_id, blocked_id, created_at) VALUES (?, ?, ?)').bind(me, id, Date.now()),
    // bloquer retire aussi l'amitié
    env.DB.prepare('DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)').bind(me, id, id, me),
  ]);
  return chatOverview(env, me);
}
export async function unblock(env: Env, me: string, other: string) {
  await env.DB.prepare('DELETE FROM blocks WHERE user_id = ? AND blocked_id = ?').bind(me, other).run();
  return chatOverview(env, me);
}

export async function report(env: Env, me: string, b: Record<string, unknown>) {
  const target = String(b.id ?? '');
  const reason = REASONS.includes(String(b.reason)) ? String(b.reason) : 'autre';
  if (target === me) throw new HttpError(400, 'Tu ne peux pas te signaler toi-même.');
  if (!await env.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(target).first()) throw new HttpError(404, 'Joueur introuvable.');
  const { n } = (await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE reporter_id = ? AND created_at > ?').bind(me, Date.now() - DAY).first<{ n: number }>())!;
  if (n >= REPORTS_PER_DAY) throw new HttpError(429, 'Tu as déjà envoyé beaucoup de signalements aujourd\u2019hui.');
  let messageId: number | null = null, excerpt: string | null = null;
  if (b.messageId) {
    const m = await env.DB.prepare('SELECT id, body, sender_id FROM messages WHERE id = ?').bind(Number(b.messageId)).first<{ id: number; body: string; sender_id: string }>();
    if (!m || m.sender_id !== target) throw new HttpError(404, 'Message introuvable.');
    messageId = m.id; excerpt = m.body;
  } else if (b.excerpt) {
    excerpt = '(partie) ' + String(b.excerpt).slice(0, MAX_LEN);      // chat d'une partie : texte envoyé par le joueur
  }
  await env.DB.prepare('INSERT INTO reports (reporter_id, target_id, message_id, excerpt, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(me, target, messageId, excerpt, reason, Date.now()).run();
  return { ok: true };
}

export async function adminReports(env: Env) {
  const rows = (await env.DB.prepare(
    `SELECT r.id, r.reason, r.excerpt, r.created_at, r.message_id, r.target_id, t.name AS target, rp.name AS reporter,
            t.chat_muted_until AS muted_until,
            (SELECT COUNT(*) FROM reports x WHERE x.target_id = r.target_id) AS total
       FROM reports r JOIN users t ON t.id = r.target_id JOIN users rp ON rp.id = r.reporter_id
      WHERE r.status = 'open' ORDER BY r.created_at DESC LIMIT 100`,
  ).all<Row>()).results;
  return { reports: rows };
}

export async function adminReportAction(env: Env, id: number, action: unknown) {
  const r = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first<{ id: number; message_id: number | null; target_id: string }>();
  if (!r) throw new HttpError(404, 'Signalement introuvable.');
  if (action === 'dismiss') {
    await env.DB.prepare("UPDATE reports SET status = 'dismissed' WHERE id = ?").bind(id).run();
  } else if (action === 'hide' || action === 'mute') {
    const steps = [env.DB.prepare("UPDATE reports SET status = 'hidden' WHERE id = ?").bind(id)];
    if (r.message_id) steps.push(env.DB.prepare('UPDATE messages SET hidden = 1 WHERE id = ?').bind(r.message_id));
    if (action === 'mute') steps.push(env.DB.prepare('UPDATE users SET chat_muted_until = ? WHERE id = ?').bind(Date.now() + 7 * DAY, r.target_id));
    await env.DB.batch(steps);
  } else throw new HttpError(400, 'Action inconnue.');
  return adminReports(env);
}

// ---------- Clans ----------
const clanOut = (c: ClanRow & { members?: number }) => ({
  id: c.id, name: c.name, tag: c.tag, emblem: c.emblem, color: c.color, description: c.description ?? '',
  open: !!c.open, points: c.points, members: c.members ?? 0, createdAt: c.created_at,
});

function cleanClanText(v: unknown, min: number, max: number, what: string) {
  const raw = String(v ?? '').replace(/\s+/g, ' ').trim();
  if ([...raw].length < min || [...raw].length > max) throw new HttpError(400, `${what} : entre ${min} et ${max} caractères.`);
  const { text, flagged } = cleanChat(raw, max);
  if (flagged) throw new HttpError(400, `${what} : choisis des mots corrects, sans lien ni numéro.`);
  return text;
}

export async function clanSearch(env: Env, q: string) {
  const query = q.trim().slice(0, 24);
  const rows = (await env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM clan_members m WHERE m.clan_id = c.id) AS members FROM clans c
      ${query ? 'WHERE c.name LIKE ?1 OR c.tag LIKE ?1' : ''} ORDER BY c.points DESC, c.created_at LIMIT 30`,
  ).bind(...(query ? [`%${query.replace(/[%_]/g, '')}%`] : [])).all<ClanRow & { members: number }>()).results;
  return { clans: rows.map(clanOut) };
}

export async function clanMine(env: Env, me: string) {
  const clan = await clanOf(env, me);
  if (!clan) return { clan: null };
  const members = (await env.DB.prepare(
    `SELECT u.id, u.name, u.elo, m.role, m.points, m.joined_at,
            json_extract(p.data, '$.equipped.avatar') AS avatar, json_extract(p.data, '$.equipped.frame') AS frame
       FROM clan_members m JOIN users u ON u.id = m.user_id LEFT JOIN profiles p ON p.user_id = u.id
      WHERE m.clan_id = ? ORDER BY m.role = 'chef' DESC, m.points DESC, m.joined_at`,
  ).bind(clan.id).all<Row>()).results;
  const lobby = env.LOBBY.get(env.LOBBY.idFromName('main'));
  const online: string[] = await (await lobby.fetch('https://lobby/online', { method: 'POST', body: JSON.stringify(members.map((m) => m.id)) })).json();
  const { n } = (await env.DB.prepare('SELECT COUNT(*) AS n FROM clans WHERE points > ?').bind(clan.points).first<{ n: number }>())!;
  const admins = await adminIds(env);
  return {
    clan: { ...clanOut({ ...clan, members: members.length }), code: clan.code, rank: n + 1 },
    role: clan.role,
    members: members.map((m) => ({
      id: String(m.id), name: String(m.name), elo: Number(m.elo), role: m.role, points: Number(m.points), online: online.includes(String(m.id)),
      avatar: avatarFor(m.avatar, String(m.id), admins), frame: cosmetic(m.frame, 'frame-', 'frame-aucun'),
    })),
  };
}

export async function clanCreate(env: Env, me: Me, b: Record<string, unknown>) {
  if (await clanOf(env, me.id)) throw new HttpError(409, 'Tu es déjà dans un clan. Quitte-le d\u2019abord.');
  const name = cleanClanText(b.name, 3, 24, 'Nom du clan');
  if (!/^[\p{L}\p{N} '’_-]+$/u.test(name)) throw new HttpError(400, 'Nom du clan : lettres, chiffres, espaces, - et _ seulement.');
  const squash = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (/(shmd|blitzbah|admin|moderat|officiel|official)/.test(squash)) throw new HttpError(400, 'Ce nom de clan est réservé.');
  const tag = String(b.tag ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{2,5}$/.test(tag)) throw new HttpError(400, 'Tag : 2 à 5 lettres ou chiffres (ex. ATLAS).');
  if (cleanChat(tag).flagged || /^(SHMD|BLITZ|ADMIN|MOD)$/.test(tag)) throw new HttpError(400, 'Ce tag est refusé.');
  const emblem = CLAN_EMBLEMS.includes(String(b.emblem)) ? String(b.emblem) : CLAN_EMBLEMS[0];
  const color = CLAN_COLORS.includes(String(b.color)) ? String(b.color) : CLAN_COLORS[0];
  const description = b.description ? cleanClanText(b.description, 0, 140, 'Description') : null;
  const id = crypto.randomUUID(), now = Date.now();
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO clans (id, name, tag, emblem, color, description, open, code, points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)')
        .bind(id, name, tag, emblem, color, description, b.open === false ? 0 : 1, newClanCode(), now),
      env.DB.prepare("INSERT INTO clan_members (clan_id, user_id, role, points, joined_at) VALUES (?, ?, 'chef', 0, ?)").bind(id, me.id, now),
    ]);
  } catch (e) {
    const m = String(e);
    if (/clans\.name|clans_name/.test(m)) throw new HttpError(409, 'Ce nom de clan est déjà pris.');
    if (/clans\.tag|clans_tag/.test(m)) throw new HttpError(409, 'Ce tag est déjà pris.');
    if (/clan_members\.user_id/.test(m)) throw new HttpError(409, 'Tu es déjà dans un clan.');
    throw e;
  }
  return clanMine(env, me.id);
}

export async function clanJoin(env: Env, me: Me, b: Record<string, unknown>) {
  if (await clanOf(env, me.id)) throw new HttpError(409, 'Tu es déjà dans un clan. Quitte-le d\u2019abord.');
  const code = String(b.code ?? '').trim().toUpperCase();
  const clan = b.id
    ? await env.DB.prepare('SELECT * FROM clans WHERE id = ?').bind(String(b.id)).first<ClanRow>()
    : await env.DB.prepare('SELECT * FROM clans WHERE code = ?').bind(code).first<ClanRow>();
  if (!clan) throw new HttpError(404, b.id ? 'Clan introuvable.' : 'Aucun clan avec ce code.');
  if (!clan.open && clan.code !== code) throw new HttpError(403, 'Ce clan est sur invitation : il faut son code.');
  const ids = await clanMemberIds(env, clan.id);
  if (ids.length >= CLAN_MAX) throw new HttpError(409, `Ce clan est complet (${CLAN_MAX} membres).`);
  try {
    await env.DB.prepare("INSERT INTO clan_members (clan_id, user_id, role, points, joined_at) VALUES (?, ?, 'membre', 0, ?)").bind(clan.id, me.id, Date.now()).run();
  } catch { throw new HttpError(409, 'Tu es déjà dans un clan.'); }
  await notifyMany(env, ids, { t: 'clan', event: 'join', name: me.name });
  return clanMine(env, me.id);
}

// Le chef qui part laisse sa place au membre le plus ancien ; le dernier qui part ferme le clan.
export async function clanLeave(env: Env, me: Me) {
  const clan = await clanOf(env, me.id);
  if (!clan) throw new HttpError(404, 'Tu n\u2019es dans aucun clan.');
  await env.DB.prepare('DELETE FROM clan_members WHERE user_id = ?').bind(me.id).run();
  const left = await clanMemberIds(env, clan.id);
  if (!left.length) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM clans WHERE id = ?').bind(clan.id),
      env.DB.prepare('DELETE FROM messages WHERE channel = ?').bind(clanChannel(clan.id)),
      env.DB.prepare('DELETE FROM chat_reads WHERE channel = ?').bind(clanChannel(clan.id)),
    ]);
  } else if (clan.role === 'chef') {
    await env.DB.prepare(`UPDATE clan_members SET role = 'chef' WHERE user_id = (SELECT user_id FROM clan_members WHERE clan_id = ? ORDER BY joined_at LIMIT 1)`)
      .bind(clan.id).run();
  }
  await notifyMany(env, left, { t: 'clan', event: 'leave', name: me.name });
  return { clan: null };
}

async function chefClan(env: Env, me: string) {
  const clan = await clanOf(env, me);
  if (!clan) throw new HttpError(404, 'Tu n\u2019es dans aucun clan.');
  if (clan.role !== 'chef') throw new HttpError(403, 'Seul le chef du clan peut faire ça.');
  return clan;
}

export async function clanKick(env: Env, me: Me, other: unknown) {
  const clan = await chefClan(env, me.id);
  const id = String(other ?? '');
  if (id === me.id) throw new HttpError(400, 'Pour partir, utilise « Quitter le clan ».');
  const { meta } = await env.DB.prepare('DELETE FROM clan_members WHERE clan_id = ? AND user_id = ?').bind(clan.id, id).run();
  if (!meta.changes) throw new HttpError(404, 'Ce joueur n\u2019est pas dans ton clan.');
  await notifyMany(env, [id], { t: 'clan', event: 'kicked', clan: clan.name });
  return clanMine(env, me.id);
}

export async function clanPromote(env: Env, me: Me, other: unknown) {
  const clan = await chefClan(env, me.id);
  const id = String(other ?? '');
  const member = await env.DB.prepare('SELECT 1 FROM clan_members WHERE clan_id = ? AND user_id = ?').bind(clan.id, id).first();
  if (!member || id === me.id) throw new HttpError(404, 'Ce joueur n\u2019est pas dans ton clan.');
  await env.DB.batch([
    env.DB.prepare("UPDATE clan_members SET role = 'chef' WHERE clan_id = ? AND user_id = ?").bind(clan.id, id),
    env.DB.prepare("UPDATE clan_members SET role = 'membre' WHERE clan_id = ? AND user_id = ?").bind(clan.id, me.id),
  ]);
  await notifyMany(env, [id], { t: 'clan', event: 'chef', clan: clan.name });
  return clanMine(env, me.id);
}

export async function clanUpdate(env: Env, me: Me, b: Record<string, unknown>) {
  const clan = await chefClan(env, me.id);
  const description = b.description !== undefined ? (String(b.description).trim() ? cleanClanText(b.description, 0, 140, 'Description') : null) : clan.description;
  const emblem = CLAN_EMBLEMS.includes(String(b.emblem)) ? String(b.emblem) : clan.emblem;
  const color = CLAN_COLORS.includes(String(b.color)) ? String(b.color) : clan.color;
  const open = b.open === undefined ? clan.open : (b.open ? 1 : 0);
  const code = b.newCode ? newClanCode() : clan.code;
  await env.DB.prepare('UPDATE clans SET description = ?, emblem = ?, color = ?, open = ?, code = ? WHERE id = ?')
    .bind(description, emblem, color, open, code, clan.id).run();
  return clanMine(env, me.id);
}

export async function clanRanking(env: Env, me: string | null) {
  const rows = (await env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM clan_members m WHERE m.clan_id = c.id) AS members FROM clans c
      ORDER BY c.points DESC, c.created_at LIMIT 50`,
  ).all<ClanRow & { members: number }>()).results;
  let mine = null;
  if (me) {
    const clan = await clanOf(env, me);
    if (clan) {
      const { n } = (await env.DB.prepare('SELECT COUNT(*) AS n FROM clans WHERE points > ?').bind(clan.points).first<{ n: number }>())!;
      mine = { rank: n + 1, id: clan.id, name: clan.name, tag: clan.tag, points: clan.points };
    }
  }
  return { top: rows.map((c, i) => ({ rank: i + 1, ...clanOut(c) })), me: mine };
}

// Points de clan : victoire classée en ligne +3, nulle +1 ; victoire classée contre l'IA Confirmé ou plus +1 (5 par jour).
export async function addClanPoints(env: Env, userId: string, points: number) {
  if (points <= 0) return;
  await env.DB.batch([
    env.DB.prepare('UPDATE clans SET points = points + ? WHERE id = (SELECT clan_id FROM clan_members WHERE user_id = ?)').bind(points, userId),
    env.DB.prepare('UPDATE clan_members SET points = points + ? WHERE user_id = ?').bind(points, userId),
  ]);
}
export async function clanPointsForAi(env: Env, userId: string, level: number, win: boolean | null, rated: boolean) {
  if (!rated || win !== true || level < 4) return;
  if (!await env.DB.prepare('SELECT 1 FROM clan_members WHERE user_id = ?').bind(userId).first()) return;
  const day = new Date().toISOString().slice(0, 10);
  const row = await env.DB.prepare('INSERT INTO clan_ai_points (user_id, day, n) VALUES (?, ?, 1) ON CONFLICT(user_id, day) DO UPDATE SET n = n + 1 RETURNING n')
    .bind(userId, day).first<{ n: number }>();
  if ((row?.n ?? 0) <= AI_POINTS_PER_DAY) await addClanPoints(env, userId, 1);
}
