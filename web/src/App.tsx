import { useEffect, useMemo, useState } from 'react';
import { Avatar } from './components/Avatar';
import { DailyGift } from './components/DailyGift';
import { toast } from './components/Toast';
import { ChatPanel } from './components/ChatPanel';
import { useWelcomeBonus, WelcomeBonus } from './components/WelcomeBonus';
import { useIntroPlaying } from './components/Intro';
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
import { More } from './pages/More';
import { PlayerProfileHost } from './components/PlayerProfile';
import { FriendDuelHost } from './components/FriendDuel';
import { PlacementHost } from './components/PlacementTest';
import { SeasonFx } from './components/SeasonFx';
import { ProfileDialog } from './components/ProfileDialog';
import { Puzzles } from './pages/Puzzles';
import { OnlineGame } from './pages/OnlineGame';
import { PlaySetup } from './pages/PlaySetup';
import { Ranking } from './pages/Ranking';
import { Shop } from './pages/Shop';
import { BOT_ELO, BOT_NAMES, closestBotLevel } from '../../shared/elo';
import { refreshAccount, useSession } from './store/auth';
import { t, useLang } from './i18n';
import { clearInvite, connectLobby, declineInvite, disconnectLobby, joinQueue, leaveQueue, onMatch, useLobby } from './store/online';
import { itemById } from './store/shop';
import { setMoreView, setPendingBook } from './store/nav';
import './pages/Ranking.css';

type Current = { kind: 'ai'; setup: Setup; id: number } | { kind: 'online'; setup: OnlineSetup; id: number };
const cadence = (base: number, inc: number) => `${base / 60}${inc ? ` + ${inc}` : ' min'}`;

// Revanche : mêmes réglages, couleurs échangées contre l'IA.
const rematchOf = (s: Setup): Setup => (s.mode === 'ai' ? { ...s, color: s.color === 'w' ? 'b' : 'w' } : s);

// Après ce délai sans adversaire, on propose un bot (toujours présenté comme un bot).
const BOT_AFTER = 20;

function Searching({ onBot }: { onBot: (setup: Setup) => void }) {
  const lobby = useLobby();
  const session = useSession();
  const [, tick] = useState(0);
  const [keepLooking, setKeepLooking] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(id); }, []);
  const since = lobby.queue?.since ?? 0;
  // un bot par recherche : nom au hasard, niveau proche de l'Elo du joueur
  const bot = useMemo(() => {
    const level = closestBotLevel(session?.user.aiElo ?? 800);
    return { level, name: BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)] };
  }, [since, session?.user.aiElo]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!lobby.queue) return null;
  const s = Math.floor((Date.now() - lobby.queue.since) / 1000);
  const offer = s >= BOT_AFTER + keepLooking;
  const playBot = () => {
    const { base, inc } = lobby.queue!;
    leaveQueue();
    onBot({ mode: 'ai', level: bot.level, color: Math.random() < 0.5 ? 'w' : 'b', base, inc, bot: { name: bot.name } });
  };
  return (
    <div className="overlay">
      <div className="dialog panel searching">
        <div className="radar">⚔️</div>
        <h2>Recherche d&apos;un adversaire</h2>
        <p className="muted">Partie classée · {cadence(lobby.queue.base, lobby.queue.inc)}</p>
        <span className="elapsed">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>
        {offer ? (
          <div className="bot-offer">
            <span className="bot-face">🤖</span>
            <div>
              <b>Personne n&apos;est libre pour l&apos;instant</b>
              <p className="muted">{t('Joue contre {bot} ({elo} Elo) en attendant. C\'est un bot (l\'IA du jeu) : la partie compte comme une partie contre l\'IA.', { bot: t('Bot {name}', { name: bot.name }), elo: BOT_ELO[bot.level] })}</p>
            </div>
          </div>
        ) : (
          <small className="muted">Si personne n&apos;est trouvé dans {BOT_AFTER} s, on te proposera un bot.</small>
        )}
        <div className="dialog-buttons">
          {offer && <button className="btn btn-gold" onClick={playBot}>Jouer contre le bot</button>}
          {offer && <button className="btn" onClick={() => setKeepLooking(s - BOT_AFTER + 30)}>Continuer à chercher</button>}
          <button className="btn" onClick={leaveQueue}>Annuler</button>
        </div>
      </div>
    </div>
  );
}

export function App() {
  const session = useSession();
  useLang();   // changer de langue réaffiche toute la page (textes construits avec t())
  const lobby = useLobby();
  const [tab, setTab] = useState<Tab>('home');
  const [game, setGame] = useState<Current | null>(null);
  const [inGame, setInGame] = useState(false);
  const [choosing, setChoosing] = useState<false | 'ai' | 'online'>(false);
  const [legal, setLegal] = useState<'terms' | 'privacy' | null>(null);
  const [editProfile, setEditProfile] = useState(false);

  const [accountReady, setAccountReady] = useState(false);
  const [welcome, closeWelcome] = useWelcomeBonus();
  const introPlaying = useIntroPlaying();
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
  // lien d'invitation (…/?join=CODE) : on rejoint la partie dès qu'on est connecté
  const [joinCode] = useState(() => {
    const c = new URLSearchParams(location.search).get('join')?.toUpperCase() ?? '';
    if (c) history.replaceState(null, '', location.pathname);
    return /^[A-Z0-9]{6}$/.test(c) ? c : '';
  });
  const [joinDone, setJoinDone] = useState(false);
  useEffect(() => {
    if (!joinCode || joinDone || !accountReady) return;
    if (!session) { toast('Connecte-toi pour rejoindre la partie de ton ami.', 'error'); return; }
    setJoinDone(true);
    startOnline({ code: joinCode });
  }, [joinCode, joinDone, accountReady, session?.user.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const playLevel = (level: number) => startAI({ mode: 'ai', level, color: Math.random() < 0.5 ? 'w' : 'b', base: 300, inc: 3 });

  const inv = lobby.invite;
  return (
    <>
      <TopBar tab={inGame ? null : tab} onTab={openTab} />
      {inGame && game?.kind === 'ai' ? (
        <Game key={game.id} setup={game.setup} onRematch={() => startAI(rematchOf(game.setup))} onNewGame={() => setChoosing('ai')} onHome={() => openTab('home')}
              onNextLevel={() => startAI({ ...game.setup, level: game.setup.level + 1 })}
              onOpenBook={(id) => { setPendingBook(id); setMoreView('library'); openTab('more'); }} />
      ) : inGame && game?.kind === 'online' ? (
        <OnlineGame key={game.id} setup={game.setup} onNewGame={() => setChoosing('online')} onHome={() => openTab('home')} />
      ) : tab === 'home' ? (
        <Home play={() => setChoosing('ai')} resume={game ? () => setInGame(true) : null} openTab={openTab} />
      ) : tab === 'shop' ? (
        <Shop onSpin={() => { setMoreView('spin'); openTab('more'); }} onEvents={() => { setMoreView('events'); openTab('more'); }} />
      ) : tab === 'missions' ? (
        <Missions onPlayLevel={playLevel} />
      ) : tab === 'puzzles' ? (
        <Puzzles />
      ) : tab === 'ranking' ? (
        <Ranking onOnline={startOnline} />
      ) : tab === 'more' ? (
        <More onPlayLevel={playLevel} onLegal={setLegal} />
      ) : null}
      {!inGame && (
        <footer className="legal-links">
          © Blitzbah · <button onClick={() => setLegal('terms')}>Conditions d&apos;utilisation</button> · <button onClick={() => setLegal('privacy')}>Confidentialité</button>
        </footer>
      )}
      {legal && <LegalDialog page={legal} onClose={() => setLegal(null)} />}
      <Toasts />
      {choosing && (
        <PlaySetup initialMode={choosing} onStart={startAI} onOnline={startOnline} onClose={() => setChoosing(false)}
                   onQuick={(base, inc) => { setChoosing(false); joinQueue(base, inc); }} />
      )}
      <Searching onBot={startAI} />
      <WelcomeBonus bonus={introPlaying ? null : welcome} onClose={closeWelcome} />
      <ChatPanel handle={!inGame && !choosing} />
      <PlayerProfileHost onEdit={() => setEditProfile(true)} />
      <FriendDuelHost onOnline={startOnline} hidden={inGame} />
      <PlacementHost hidden={inGame} onPlayLevel={playLevel} onPuzzles={() => openTab('puzzles')}
                     onLibrary={() => { setMoreView('library'); openTab('more'); }} />
      {!inGame && <SeasonFx />}
      {editProfile && <ProfileDialog onClose={() => setEditProfile(false)} />}
      {accountReady && !introPlaying && !welcome && !inGame && !choosing && !inv && !lobby.queue && <DailyGift />}
      {inv && (
        <div className="overlay">
          <div className="dialog panel invite-card">
            <Avatar emoji={itemById(inv.from.avatar)?.avatar ?? '♞'} frame={itemById(inv.from.frame)?.frame ?? 'none'} size={72} />
            <h2>{t('{name} te défie !', { name: inv.from.name })}</h2>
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
