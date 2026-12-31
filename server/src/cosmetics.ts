// Avatars montrés aux autres joueurs : le logo du jeu est réservé aux comptes admin.
import type { Env } from './index';
import { findItem } from '../../shared/catalog';

export const DEFAULT_AVATAR = 'avatar-cavalier';

// Comptes admin (ADMIN_EMAILS, compte Google sans mot de passe), gardés une minute en mémoire
let cache: { at: number; key: string; ids: Set<string> } | null = null;
export async function adminIds(env: Env): Promise<Set<string>> {
  const emails = (env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean);
  const key = emails.join(',');
  if (cache && cache.key === key && Date.now() - cache.at < 60_000) return cache.ids;
  let ids = new Set<string>();
  if (emails.length) {
    const rows = (await env.DB.prepare(
      `SELECT id FROM users WHERE google_sub IS NOT NULL AND pass_hash IS NULL AND lower(email) IN (${emails.map(() => '?').join(',')})`,
    ).bind(...emails).all<{ id: string }>()).results;
    ids = new Set(rows.map((r) => String(r.id)));
  }
  cache = { at: Date.now(), key, ids };
  return ids;
}

export function avatarFor(v: unknown, userId: string, admins: Set<string>): string {
  const a = typeof v === 'string' && /^avatar-[a-z0-9-]{1,36}$/.test(v) ? v : '';
  if (!a || !findItem(a)) return DEFAULT_AVATAR;
  if (findItem(a)!.admin && !admins.has(String(userId))) return DEFAULT_AVATAR;
  return a;
}
