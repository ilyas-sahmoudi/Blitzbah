import { useCallback, useEffect, useState } from 'react';
import { itemById } from '../../../shared/catalog';
import { call } from '../store/auth';
import { Avatar } from './Avatar';
import './AdminPanel.css';

// Page Admin (créateur du jeu seulement) : qui est en ligne, qui s'est connecté, tous les comptes.
interface AdminPlayer {
  id: string; name: string; email: string | null; google: boolean; created_at: number; last_seen: number | null;
  elo: number; ai_elo: number; games: number; avatar: string; online: boolean; onlineSince: number | null;
}
interface AdminData {
  now: number;
  counts: { total: number; online: number; today: number; week: number; newToday: number };
  players: AdminPlayer[];
  logins: { at: number; method: string; id: string; name: string }[];
}

interface Report { id: number; reason: string; excerpt: string | null; created_at: number; message_id: number | null; target_id: string; target: string; reporter: string; muted_until: number | null; total: number }
const REASON: Record<string, string> = { insultes: 'Insultes', harcelement: 'Harcèlement', arnaque: 'Arnaque / lien', triche: 'Triche', autre: 'Autre' };

// Signalements du chat : masquer le message, couper le chat 7 jours, ou classer sans suite
function Reports() {
  const [list, setList] = useState<Report[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { call<{ reports: Report[] }>('/admin/reports').then((r) => setList(r.reports)).catch((e: Error) => setError(e.message)); }, []);
  useEffect(load, [load]);
  const act = (id: number, action: 'hide' | 'mute' | 'dismiss') =>
    call<{ reports: Report[] }>(`/admin/reports/${id}`, { method: 'POST', body: JSON.stringify({ action }) }).then((r) => setList(r.reports)).catch((e: Error) => setError(e.message));
  if (error) return <p className="auth-error">{error}</p>;
  if (!list) return <p className="muted">Chargement…</p>;
  if (!list.length) return <p className="muted admin-empty">Aucun signalement en attente. 👍</p>;
  return (
    <ul className="admin-list admin-reports">
      {list.map((r) => (
        <li key={r.id}>
          <span className="admin-who">
            <b translate="no">{r.target}</b>
            <small className="muted">{REASON[r.reason] ?? r.reason} · signalé par <span translate="no">{r.reporter}</span> · {when(r.created_at)} · {r.total} signalement{r.total > 1 ? 's' : ''} au total
              {r.muted_until && r.muted_until > Date.now() ? ' · chat coupé' : ''}</small>
            {r.excerpt && <q translate="no">{r.excerpt}</q>}
          </span>
          <span className="report-actions">
            <button className="btn" onClick={() => act(r.id, 'hide')} title="Masquer le message">🙈 Masquer</button>
            <button className="btn" onClick={() => act(r.id, 'mute')} title="Masquer et couper son chat 7 jours">🔇 7 jours</button>
            <button className="btn" onClick={() => act(r.id, 'dismiss')} title="Rien à faire">✓ OK</button>
          </span>
        </li>
      ))}
    </ul>
  );
}

const METHOD: Record<string, string> = { password: 'Mot de passe', google: 'Google', register: 'Inscription' };
const REFRESH_MS = 15_000;

// « il y a 5 min », « il y a 3 h », « hier », puis la date
function ago(t: number | null, now: number) {
  if (!t) return 'jamais';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'à l\u2019instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 2 * 86400) return 'hier';
  return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
const when = (t: number) => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const face = (avatar: string) => itemById(avatar)?.avatar ?? '♞';

export function AdminPanel({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'live' | 'logins' | 'players' | 'reports'>('live');

  const load = useCallback(() => {
    call<AdminData>('/admin/connexions').then((d) => { setData(d); setError(''); }).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const now = data?.now ?? Date.now();
  const online = data?.players.filter((p) => p.online) ?? [];
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog panel admin-panel" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Fermer">✕</button>
        <h2>🛡️ Admin</h2>
        <p className="muted admin-note">Mis à jour toutes les 15 secondes · visible seulement par toi</p>
        {error && <p className="auth-error">{error}</p>}
        {data && (
          <>
            <div className="admin-stats">
              <div><b className="live-num">{data.counts.online}</b><span>en ligne</span></div>
              <div><b>{data.counts.today}</b><span>actifs aujourd&apos;hui</span></div>
              <div><b>{data.counts.week}</b><span>cette semaine</span></div>
              <div><b>{data.counts.total}</b><span>comptes{data.counts.newToday ? ` · +${data.counts.newToday} auj.` : ''}</span></div>
            </div>
            <div className="admin-tabs">
              <button className={tab === 'live' ? 'on' : ''} onClick={() => setTab('live')}>En ligne ({online.length})</button>
              <button className={tab === 'logins' ? 'on' : ''} onClick={() => setTab('logins')}>Connexions</button>
              <button className={tab === 'players' ? 'on' : ''} onClick={() => setTab('players')}>Tous les joueurs</button>
              <button className={tab === 'reports' ? 'on' : ''} onClick={() => setTab('reports')}>🚩 Signalements</button>
            </div>

            {tab === 'live' && (
              online.length === 0 ? <p className="muted admin-empty">Personne n&apos;est connecté pour le moment.</p> : (
                <ul className="admin-list">
                  {online.map((p) => (
                    <li key={p.id}>
                      <span className="av-wrap"><Avatar emoji={face(p.avatar)} frame="none" size={36} /><i className="dot-online on" /></span>
                      <span className="admin-who"><b>{p.name}</b><small className="muted">IA {p.ai_elo} · En ligne {p.elo} · {p.games} parties</small></span>
                      <small className="admin-time">{p.onlineSince ? `depuis ${ago(p.onlineSince, now).replace('il y a ', '')}` : 'actif'}</small>
                    </li>
                  ))}
                </ul>
              )
            )}

            {tab === 'logins' && (
              data.logins.length === 0 ? <p className="muted admin-empty">Aucune connexion enregistrée pour l&apos;instant (le suivi commence maintenant).</p> : (
                <ul className="admin-list">
                  {data.logins.map((l, i) => (
                    <li key={l.id + l.at + i}>
                      <span className="admin-who"><b>{l.name}</b><small className="muted">{when(l.at)}</small></span>
                      <span className={`admin-badge m-${l.method}`}>{METHOD[l.method] ?? l.method}</span>
                      <small className="admin-time">{ago(l.at, now)}</small>
                    </li>
                  ))}
                </ul>
              )
            )}

            {tab === 'reports' && <Reports />}

            {tab === 'players' && (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Joueur</th><th>Email</th><th>Inscrit</th><th>Dernière activité</th><th>Parties</th><th>Elo IA</th><th>Elo en ligne</th></tr></thead>
                  <tbody>
                    {data.players.map((p) => (
                      <tr key={p.id}>
                        <td><i className={`dot-online ${p.online ? 'on' : ''}`} /> {p.name}</td>
                        <td className="muted">{p.email ?? '—'}{p.google ? ' · G' : ''}</td>
                        <td>{new Date(p.created_at).toLocaleDateString('fr-FR')}</td>
                        <td>{p.online ? <b className="admin-on">en ligne</b> : ago(p.last_seen, now)}</td>
                        <td>{p.games}</td>
                        <td>{p.ai_elo}</td>
                        <td>{p.elo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        {!data && !error && <p className="muted">Chargement…</p>}
      </div>
    </div>
  );
}
