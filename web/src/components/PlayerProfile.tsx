import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { t, useLang } from '../i18n';
import { call, useSession } from '../store/auth';
import { levelOf } from '../store/profile';
import { itemById } from '../store/shop';
import { countryName, flagOf } from '../data/countries';
import { Avatar } from './Avatar';
import { openDuel } from '../store/nav';
import './PlayerProfile.css';

interface PublicProfile {
  id: string; name: string; country: string | null; since: number; avatar: string; frame: string; xp: number; badge: number;
  trophies: { id: string; icon: string; name: string }[];
  online: { elo: number; games: number; wins: number; rated: number };
  ai: { elo: number; games: number; wins: number };
  clan: { name: string; tag: string; color: string; emblem: string } | null;
}

// Ouvre le profil public d'un joueur depuis n'importe où (classement, chat, clan…)
type Listener = (id: string | null) => void;
const listeners = new Set<Listener>();
export function openPlayer(id: string) { listeners.forEach((l) => l(id)); }

export function PlayerProfileHost({ onEdit }: { onEdit?: () => void }) {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { listeners.add(setId); return () => { listeners.delete(setId); }; }, []);
  if (!id) return null;
  return createPortal(<PlayerProfile id={id} onClose={() => setId(null)} onEdit={onEdit} />, document.body);
}

export function PlayerProfile({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const session = useSession();
  const lang = useLang();
  const [p, setP] = useState<PublicProfile | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    call<PublicProfile>(`/players/${encodeURIComponent(id)}`).then((x) => live && setP(x)).catch((e) => live && setError((e as Error).message));
    return () => { live = false; };
  }, [id]);
  const mine = session?.user.id === id;
  const pct = (w: number, g: number) => (g ? `${Math.round((w / g) * 100)} %` : '—');
  const since = p ? new Date(p.since).toLocaleDateString(lang === 'ar' ? 'ar-MA' : lang, { month: 'long', year: 'numeric' }) : '';
  return (
    <div className="overlay player-overlay" onClick={onClose}>
      <div className="dialog panel player-profile" onClick={(e) => e.stopPropagation()}>
        {!p && !error && <div className="pp-loading">♞</div>}
        {error && <p className="auth-error">{error}</p>}
        {p && (
          <>
            <div className="pp-banner" />
            <div className="pp-head">
              <Avatar emoji={itemById(p.avatar)?.avatar ?? '♞'} frame={itemById(p.frame)?.frame ?? 'none'} size={92} />
              <h2 translate="no">{p.name}</h2>
              <div className="pp-tags">
                {p.country && <span className="pp-country">{flagOf(p.country)} {countryName(p.country, lang)}</span>}
                <span className="pp-level">{t('Niveau {n}', { n: levelOf(p.xp).level })}</span>
                {p.clan && <span className="pp-clan" style={{ borderColor: p.clan.color, color: p.clan.color }} translate="no">{p.clan.emblem} [{p.clan.tag}] {p.clan.name}</span>}
              </div>
              <small className="muted">{t('Membre depuis {date}', { date: since })}</small>
            </div>
            <div className="pp-stats">
              <div><b>{p.online.elo}</b><span>Elo en ligne</span></div>
              <div><b>{p.ai.elo}</b><span>Elo IA</span></div>
              <div><b>{p.online.games + p.ai.games}</b><span>Parties</span></div>
              <div><b>{pct(p.online.wins + p.ai.wins, p.online.games + p.ai.games)}</b><span>Victoires</span></div>
            </div>
            <div className="pp-badges">
              <span className={`pp-badge ${p.badge === 7 ? 'full' : ''}`}>🏅 {t('Défi des 7 IA : {n}/7', { n: p.badge })}</span>
            </div>
            {p.trophies.length > 0 && (
              <div className="pp-trophies">
                <h3>Trophées</h3>
                <div>{p.trophies.map((tr, i) => <span key={tr.id} className="pp-trophy" title={t(tr.name)} style={{ animationDelay: `${i * 60}ms` }}>{tr.icon}</span>)}</div>
              </div>
            )}
            <div className="dialog-buttons">
              <button className="btn" onClick={onClose}>Fermer</button>
              {mine && onEdit && <button className="btn btn-gold" onClick={() => { onClose(); onEdit(); }}>Modifier mon profil</button>}
              {!mine && session && <button className="btn btn-gold" onClick={() => { onClose(); openDuel(p.id); }}>⚔️ Défier</button>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
