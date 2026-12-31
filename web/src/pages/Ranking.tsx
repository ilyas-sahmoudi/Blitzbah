import { useCallback, useEffect, useMemo, useState } from 'react';
import { t as tr } from '../i18n';
import { createPortal } from 'react-dom';
import { AuthDialog } from '../components/AuthDialog';
import { Avatar } from '../components/Avatar';
import { EloCurve } from '../components/EloCurve';
import { toast } from '../components/Toast';
import { LEVELS } from '../game/useGame';
import type { OnlineSetup } from '../game/useOnlineGame';
import { BOT_ELO, botLevel } from '../../../shared/elo';
import { call, useSession } from '../store/auth';
import { inviteFriend, markOnline, onFriendsChange, useLobby, type Opponent } from '../store/online';
import { itemById } from '../store/shop';
import { clanRanking, type ClanRankRow } from '../store/clan';
import { openChat } from '../store/chat';
import './Ranking.css';
import { openPlayer } from '../components/PlayerProfile';

interface Row extends Opponent { rank: number; games: number; wins: number; badge?: number; clan?: { tag: string; color: string } | null }
interface Board { mode?: 'ai' | 'online'; top: Row[]; me: { rank: number; elo: number; games: number } | null }
interface Friends { friends: (Opponent & { online: boolean })[]; incoming: Opponent[]; outgoing: Opponent[] }
interface GameRow { id: string; result: string; reason: string; rated: number; base: number; inc: number; white: string | null; black: string | null;
  white_id: string; black_id: string; elo_after: number; white_delta: number; black_delta: number; ended_at: number; plies: number; kind?: 'ai' | 'online' }

const DEFIS = [{ label: '3 + 2', base: 180, inc: 2 }, { label: '5 + 3', base: 300, inc: 3 }, { label: '10 min', base: 600, inc: 0 }];

function PlayerAvatar({ p, size = 40 }: { p: Opponent; size?: number }) {
  return <Avatar emoji={itemById(p.avatar)?.avatar ?? '♞'} frame={itemById(p.frame)?.frame ?? 'none'} size={size} />;
}

// Carte du joueur : son rang, son Elo et sa courbe. Toujours visible, au-dessus du Top 50 et de l'historique.
function MyRank({ data, games, mode }: { data: Board | null; games: GameRow[] | null; mode: 'ai' | 'online' }) {
  const session = useSession();
  const points = useMemo(() => {
    const rated = (games ?? []).filter((g) => g.rated && (g.kind ?? 'online') === mode).reverse();
    if (!rated.length) return [];
    const first = rated[0];
    const before = first.elo_after - (first.white_id === session?.user.id ? first.white_delta : first.black_delta);
    return [before, ...rated.map((g) => g.elo_after)];
  }, [games, session?.user.id, mode]);
  if (!session) return null;
  const me = data?.me;
  const myElo = mode === 'ai' ? session.user.aiElo ?? 800 : session.user.elo;
  return (
    <div className="panel my-rank-card">
      <div className="my-rank">
        <span>{mode === 'ai' ? 'Ton classement IA' : 'Ton classement en ligne'}</span>
        <b>{me ? `#${me.rank}` : '—'}</b>
        <span>{me?.elo ?? myElo} Elo · {me?.games ?? 0} parties classées{!me ? ' · ta 1re partie te place' : ''}</span>
      </div>
      {games && <EloCurve points={points} />}
    </div>
  );
}

function Leaderboard({ data, error }: { data: Board | null; error: string }) {
  const session = useSession();
  if (error) return <p className="muted empty">{error}</p>;
  if (!data) return <div className="spinner center" />;
  const medal = (r: number) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r);
  return (
    <>
      {data.top.length === 0 ? (
        <p className="muted empty">Personne n&apos;a encore joué de partie classée. Sois le premier ! ⚡</p>
      ) : (
        <div className="board-list panel">
          {data.top.map((r) => (
            <div key={r.id} className={`lb-row clickable ${r.id === session?.user.id ? 'me' : ''} ${r.rank <= 3 ? 'podium' : ''}`}
                 role="button" tabIndex={0} title="Voir le profil" onClick={() => openPlayer(r.id)} onKeyDown={(e) => { if (e.key === 'Enter') openPlayer(r.id); }}>
              <span className="lb-rank">{medal(r.rank)}</span>
              <PlayerAvatar p={r} size={38} />
              <span className="lb-name"><span translate="no">{r.name}</span>{r.clan && <em className="lb-clan" translate="no" style={{ ['--clan' as string]: r.clan.color }}>[{r.clan.tag}]</em>}{!!r.badge && <em className={`lb-badge ${r.badge === 7 ? 'full' : ''}`} title="Défi des 7 IA">🏅 {r.badge}/7</em>}<small>{r.games} parties · {Math.round((r.wins / Math.max(1, r.games)) * 100)} % de victoires</small></span>
              <span className="lb-elo">{r.elo}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

type ClanBoardData = Awaited<ReturnType<typeof clanRanking>>;
function ClanBoard() {
  const session = useSession();
  const [data, setData] = useState<ClanBoardData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { clanRanking().then(setData).catch((e: Error) => setError(e.message)); }, []);
  if (error) return <p className="muted empty">{error}</p>;
  if (!data) return <div className="spinner center" />;
  const medal = (r: number) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r);
  return (
    <>
      <div className="panel my-rank-card">
        <div className="my-rank">
          <span>Ton clan</span>
          <b>{data.me ? `#${data.me.rank}` : '—'}</b>
          <span>{data.me ? <><span translate="no">{data.me.name} [{data.me.tag}]</span> · {data.me.points} pts</> : tr('Tu n\u2019es dans aucun clan.')}</span>
        </div>
        {session && <button className="btn btn-gold" onClick={() => openChat('clan')}>{data.me ? tr('💬 Chat du clan') : tr('🛡️ Rejoindre ou créer un clan')}</button>}
      </div>
      {data.top.length === 0 ? (
        <p className="muted empty">Aucun clan pour l&apos;instant. Crée le premier dans 💬 Discussions › Clan !</p>
      ) : (
        <div className="board-list panel">
          {data.top.map((c: ClanRankRow) => (
            <div key={c.id} className={`lb-row ${c.id === data.me?.id ? 'me' : ''} ${c.rank <= 3 ? 'podium' : ''}`}>
              <span className="lb-rank">{medal(c.rank)}</span>
              <span className="lb-clan-badge" style={{ ['--clan' as string]: c.color }}>{c.emblem}</span>
              <span className="lb-name"><span translate="no">{c.name}</span><em className="lb-clan" translate="no" style={{ ['--clan' as string]: c.color }}>[{c.tag}]</em>
                <small>{c.members === 1 ? tr('1 membre') : tr('{n} membres', { n: c.members })}{c.open ? '' : ' · 🔒'}</small></span>
              <span className="lb-elo">{c.points}<small>pts</small></span>
            </div>
          ))}
        </div>
      )}
      <p className="muted clan-rules">Points : +3 par victoire classée en ligne, +1 par nulle classée, +1 par victoire classée contre l&apos;IA Confirmé ou plus (5 par jour).</p>
    </>
  );
}

function FriendsTab({ onOnline }: { onOnline: (s: OnlineSetup) => void }) {
  const lobby = useLobby();
  const [data, setData] = useState<Friends | null>(null);
  const [name, setName] = useState('');
  const [defi, setDefi] = useState(1);
  const show = useCallback((d: Friends) => { markOnline(d.friends.filter((f) => f.online).map((f) => f.id)); setData(d); }, []);
  const load = useCallback(() => { call<Friends>('/friends').then(show).catch((e: Error) => toast(e.message, 'error')); }, [show]);
  useEffect(() => { load(); return onFriendsChange(load); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try { show(await call<Friends>('/friends', { method: 'POST', body: JSON.stringify({ name }) })); setName(''); toast('Demande envoyée !', 'ok'); }
    catch (err) { toast((err as Error).message, 'error'); }
  };
  const accept = async (id: string) => show(await call<Friends>('/friends/accept', { method: 'POST', body: JSON.stringify({ id }) }));
  const remove = async (id: string) => show(await call<Friends>(`/friends/${id}`, { method: 'DELETE' }));
  const challenge = async (f: Opponent) => {
    try {
      const { code } = await call<{ code: string }>('/games/code', { method: 'POST' });
      const t = DEFIS[defi];
      onOnline({ code, create: true, base: t.base, inc: t.inc });
      setTimeout(() => inviteFriend(f.id, code, t.base, t.inc), 900);   // le temps que la partie existe
      toast(tr('Défi envoyé à {name}', { name: f.name }), 'ok');
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  if (!data) return <div className="spinner center" />;
  const isOnline = (id: string) => lobby.online.includes(id);
  return (
    <>
      <form className="add-friend panel" onSubmit={add}>
        <input value={name} maxLength={20} placeholder="Pseudo de ton ami" onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-gold">Ajouter</button>
      </form>

      {data.incoming.length > 0 && (
        <section>
          <h3>Demandes reçues</h3>
          <div className="board-list panel">
            {data.incoming.map((f) => (
              <div key={f.id} className="lb-row">
                <PlayerAvatar p={f} />
                <span className="lb-name clickable-name" onClick={() => openPlayer(f.id)}><span translate="no">{f.name}</span><small>{f.elo} Elo</small></span>
                <button className="btn" onClick={() => remove(f.id)}>Refuser</button>
                <button className="btn btn-gold" onClick={() => accept(f.id)}>Accepter</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="friends-head">
          <h3>Mes amis ({data.friends.length})</h3>
          <div className="chips small">
            <span className="muted">Défi en</span>
            {DEFIS.map((d, i) => <button key={d.label} className={`chip ${defi === i ? 'on' : ''}`} onClick={() => setDefi(i)}>{d.label}</button>)}
          </div>
        </div>
        {data.friends.length === 0 ? (
          <p className="muted empty">Ajoute un ami avec son pseudo pour le défier.</p>
        ) : (
          <div className="board-list panel">
            {data.friends.map((f) => (
              <div key={f.id} className="lb-row">
                <span className="av-wrap"><PlayerAvatar p={f} /><i className={`dot-online ${isOnline(f.id) ? 'on' : ''}`} /></span>
                <span className="lb-name clickable-name" onClick={() => openPlayer(f.id)}><span translate="no">{f.name}</span><small>{f.elo} Elo · {isOnline(f.id) ? 'en ligne' : 'hors ligne'}</small></span>
                <button className="btn btn-violet" disabled={!isOnline(f.id)} onClick={() => challenge(f)}>⚔️ Défier</button>
                <button className="icon-x" title="Retirer" onClick={() => { if (confirm(tr('Retirer {name} de tes amis ?', { name: f.name }))) remove(f.id); }}>✕</button>
              </div>
            ))}
          </div>
        )}
      </section>

      {data.outgoing.length > 0 && (
        <section>
          <h3>En attente de réponse</h3>
          <div className="board-list panel">
            {data.outgoing.map((f) => (
              <div key={f.id} className="lb-row">
                <PlayerAvatar p={f} />
                <span className="lb-name clickable-name" onClick={() => openPlayer(f.id)}><span translate="no">{f.name}</span><small>demande envoyée</small></span>
                <button className="btn" onClick={() => remove(f.id)}>Annuler</button>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function playerName(name: string | null, id: string) {
  const level = botLevel(id);
  return level === null ? name ?? tr('Joueur supprimé') : tr('IA {level} ({elo})', { level: tr(LEVELS[level]), elo: BOT_ELO[level] });
}

function History({ games, error }: { games: GameRow[] | null; error: string }) {
  const session = useSession();
  if (error) return <p className="muted empty">{error}</p>;
  if (!games) return <div className="spinner center" />;
  if (games.length === 0) return <p className="muted empty">Pas encore de partie. Joue contre l&apos;IA ou en ligne !</p>;
  return (
    <div className="board-list panel">
      {games.map((g) => {
        const white = g.white_id === session?.user.id;
        const opp = white ? playerName(g.black, g.black_id) : playerName(g.white, g.white_id);
        const score = g.result === '1/2-1/2' ? 'nul' : (g.result === '1-0') === white ? 'win' : 'loss';
        const delta = white ? g.white_delta : g.black_delta;
        return (
          <div key={g.id} className="lb-row">
            <span className={`res ${score}`}>{score === 'win' ? 'V' : score === 'loss' ? 'D' : 'N'}</span>
            <span className="lb-name">contre {opp}<small>{g.reason} · {Math.ceil(g.plies / 2)} coups · {new Date(g.ended_at).toLocaleDateString('fr-FR')}</small></span>
            <span className={`lb-elo ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`}>{g.rated ? `${delta > 0 ? '+' : ''}${delta}` : 'non classée'}
              {!!g.rated && <small>{g.elo_after} Elo</small>}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Ranking({ onOnline }: { onOnline: (s: OnlineSetup) => void }) {
  const session = useSession();
  const [tab, setTab] = useState<'top' | 'friends' | 'games'>('top');
  const [mode, setMode] = useState<'ai' | 'online' | 'clans'>('ai');
  const [login, setLogin] = useState(false);
  const [data, setData] = useState<Board | null>(null);
  const [games, setGames] = useState<GameRow[] | null>(null);
  const [error, setError] = useState('');
  const [gamesError, setGamesError] = useState('');
  const userId = session?.user.id, elo = session?.user.elo, aiElo = session?.user.aiElo;
  useEffect(() => {
    let live = true;
    setData(null); setError('');
    if (mode !== 'clans') call<Board>(`/leaderboard?mode=${mode}`).then((d) => live && setData(d)).catch((e: Error) => live && setError(e.message));
    if (userId) call<GameRow[]>('/games').then((g) => live && setGames(g)).catch((e: Error) => live && setGamesError(e.message));
    else setGames(null);
    return () => { live = false; };
  }, [userId, elo, aiElo, mode]);
  return (
    <main className="ranking">
      <header className="ranking-head">
        <h1>🏆 Classement</h1>
        <div className="chips">
          <button className={`chip ${tab === 'top' ? 'on' : ''}`} onClick={() => setTab('top')}>Top 50</button>
          <button className={`chip ${tab === 'friends' ? 'on' : ''}`} onClick={() => setTab('friends')}>Amis</button>
          <button className={`chip ${tab === 'games' ? 'on' : ''}`} onClick={() => setTab('games')}>Historique</button>
        </div>
      </header>
      {tab === 'top' && (
        <div className="lb-modes">
          <button className={mode === 'ai' ? 'on' : ''} onClick={() => setMode('ai')}>🤖 Classement IA</button>
          <button className={mode === 'online' ? 'on' : ''} onClick={() => setMode('online')}>🌐 Classement en ligne</button>
          <button className={mode === 'clans' ? 'on' : ''} onClick={() => setMode('clans')}>🛡️ Clans</button>
        </div>
      )}
      {tab === 'top' && mode !== 'clans' && <MyRank data={data} games={games} mode={mode} />}
      {tab === 'top' ? (mode === 'clans' ? <ClanBoard /> : <Leaderboard data={data} error={error} />) : !session ? (
        <div className="panel login-needed">
          <p>Connecte-toi pour ajouter des amis et voir tes parties.</p>
          <button className="btn btn-gold" onClick={() => setLogin(true)}>Se connecter</button>
        </div>
      ) : tab === 'friends' ? <FriendsTab onOnline={onOnline} /> : <History games={games} error={gamesError} />}
      {login && createPortal(<AuthDialog onClose={() => setLogin(false)} />, document.body)}
    </main>
  );
}
