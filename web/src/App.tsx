import { useEffect, useState } from 'react';
import { Avatar } from './components/Avatar';
import { DailyGift } from './components/DailyGift';
import { LevelDialog } from './components/LevelPicker';
import { Toasts } from './components/Toast';
import { TopBar, type Tab } from './components/TopBar';
import { setMusicScene } from './game/musicEngine';
import { ui, useScrollTicks } from './game/sound';
import type { Setup } from './game/useGame';
import type { OnlineSetup } from './game/useOnlineGame';
import { Game } from './pages/Game';
import { Home } from './pages/Home';
import { LegalDialog } from './pages/Legal';
import { Missions } from './pages/Missions';
import { Puzzles } from './pages/Puzzles';
import { OnlineGame } from './pages/OnlineGame';
import { PlaySetup } from './pages/PlaySetup';
import { Ranking } from './pages/Ranking';
import { Shop } from './pages/Shop';
import { refreshAccount, useSession } from './store/auth';
import { clearInvite, connectLobby, declineInvite, disconnectLobby, joinQueue, leaveQueue, onMatch, useLobby } from './store/online';
import { itemById } from './store/shop';
import './pages/Ranking.css';

type Current = { kind: 'ai'; setup: Setup; id: number } | { kind: 'online'; setup: OnlineSetup; id: number };
const cadence = (base: number, inc: number) => `${base / 60}${inc ? ` + ${inc}` : ' min'}`;

// Revanche : mêmes réglages, couleurs échangées contre l'IA.
const rematchOf = (s: Setup): Setup => (s.mode === 'ai' ? { ...s, color: s.color === 'w' ? 'b' : 'w' } : s);

function Searching() {
  const lobby = useLobby();
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(id); }, []);
  if (!lobby.queue) return null;
  const s = Math.floor((Date.now() - lobby.queue.since) / 1000);
  return (
    <div className="overlay">
      <div className="dialog panel searching">
        <div className="radar">⚔️</div>
        <h2>Recherche d&apos;un adversaire</h2>
        <p className="muted">Partie classée · {cadence(lobby.queue.base, lobby.queue.inc)}</p>
        <span className="elapsed">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>
        <button className="btn" onClick={leaveQueue}>Annuler</button>
      </div>
    </div>
  );
}

export function App() {
  const session = useSession();
  const lobby = useLobby();
  const [tab, setTab] = useState<Tab>('home');
  const [game, setGame] = useState<Current | null>(null);
  const [inGame, setInGame] = useState(false);
  const [choosing, setChoosing] = useState<false | 'ai' | 'online'>(false);
  const [levelLater, setLevelLater] = useState(false);
  const [legal, setLegal] = useState<'terms' | 'privacy' | null>(null);

  const [accountReady, setAccountReady] = useState(false);
  useEffect(() => { refreshAccount().finally(() => setAccountReady(true)); }, []);
  useEffect(() => setMusicScene(inGame && game ? 'game' : 'menu'), [inGame, !!game]);   // eslint-disable-line react-hooks/exhaustive-deps
  // le salon en ligne suit la connexion au compte
  useEffect(() => {
    if (session) connectLobby(); else disconnectLobby();
  }, [session?.user.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const openTab = (t: Tab) => { if (t !== tab || inGame) ui('tab'); setTab(t); setInGame(false); };
  useScrollTicks();
  const startAI = (setup: Setup) => { setGame({ kind: 'ai', setup, id: Date.now() }); setInGame(true); setChoosing(false); };
  const startOnline = (setup: OnlineSetup) => { setGame({ kind: 'online', setup, id: Date.now() }); setInGame(true); setChoosing(false); };
  useEffect(() => onMatch((m) => startOnline({ code: m.code })), []);

  const inv = lobby.invite;
  return (
    <>
      <TopBar tab={inGame ? null : tab} onTab={openTab} />
      {inGame && game?.kind === 'ai' ? (
        <Game key={game.id} setup={game.setup} onRematch={() => startAI(rematchOf(game.setup))} onNewGame={() => setChoosing('ai')} onHome={() => openTab('home')} />
      ) : inGame && game?.kind === 'online' ? (
        <OnlineGame key={game.id} setup={game.setup} onNewGame={() => setChoosing('online')} onHome={() => openTab('home')} />
      ) : tab === 'home' ? (
        <Home play={() => setChoosing('ai')} resume={game ? () => setInGame(true) : null} openTab={openTab} />
      ) : tab === 'shop' ? (
        <Shop />
      ) : tab === 'missions' ? (
        <Missions />
      ) : tab === 'puzzles' ? (
        <Puzzles />
      ) : tab === 'ranking' ? (
        <Ranking onOnline={startOnline} />
      ) : null}
      {!inGame && (
        <footer className="legal-links">
          © SHMD Chess · <button onClick={() => setLegal('terms')}>Conditions d&apos;utilisation</button> · <button onClick={() => setLegal('privacy')}>Confidentialité</button>
        </footer>
      )}
      {legal && <LegalDialog page={legal} onClose={() => setLegal(null)} />}
      <Toasts />
      {choosing && (
        <PlaySetup initialMode={choosing} onStart={startAI} onOnline={startOnline} onClose={() => setChoosing(false)}
                   onQuick={(base, inc) => { setChoosing(false); joinQueue(base, inc); }} />
      )}
      <Searching />
      {accountReady && !inGame && !choosing && !inv && !lobby.queue && <DailyGift />}
      {session?.user.needLevel && !levelLater && !inGame && !choosing && !lobby.queue && <LevelDialog onClose={() => setLevelLater(true)} />}
      {inv && (
        <div className="overlay">
          <div className="dialog panel invite-card">
            <Avatar emoji={itemById(inv.from.avatar)?.avatar ?? '♞'} frame={itemById(inv.from.frame)?.frame ?? 'none'} size={72} />
            <h2>{inv.from.name} te défie !</h2>
            <p className="muted">{inv.from.elo} Elo · {cadence(inv.base, inv.inc)} · partie amicale</p>
            <div className="dialog-buttons">
              <button className="btn" onClick={declineInvite}>Refuser</button>
              <button className="btn btn-gold" onClick={() => { clearInvite(); startOnline({ code: inv.code }); }}>Accepter</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
