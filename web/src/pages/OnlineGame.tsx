import { useEffect, useRef, useState } from 'react';
import { ReportDialog } from '../components/ChatPanel';
import { t } from '../i18n';
import { Avatar, VictoryEffect } from '../components/Avatar';
import { BoardView, useBoardView, ViewToggle } from '../components/BoardView';
import { MoveList, useReview, Versus } from '../components/MoveList';
import { CoachPanel } from '../components/CoachPanel';
import { enginePromise } from '../game/useGame';
import type { Engine } from '../engine/wasm';
import { MusicPlayer } from '../components/MusicPlayer';
import { SoundLabel, useGameSounds, useSound, type Outcome } from '../game/sound';
import { toast } from '../components/Toast';
import { QUICK, REACTIONS, useOnlineGame, type OnlineSetup } from '../game/useOnlineGame';
import { refreshAccount } from '../store/auth';
import { itemById, useCosmetics } from '../store/shop';
import './Game.css';
import './OnlineGame.css';
import { useMatchMusic } from '../game/matchMoment';

type Color = 'w' | 'b';

function formatClock(ms: number) {
  const s = Math.ceil(ms / 1000);
  if (ms < 10000) return `0:${(ms / 1000).toFixed(1).padStart(4, '0')}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
const cadence = (base: number, inc: number) => (base === 0 ? 'Sans limite' : `${base / 60}${inc ? ` + ${inc}` : ' min'}`);

export function OnlineGame({ setup, onHome, onNewGame }: { setup: OnlineSetup; onHome: () => void; onNewGame: () => void }) {
  const g = useOnlineGame(setup);
  const look = useCosmetics();
  const { view, toggle } = useBoardView();
  const [flipped, setFlipped] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [text, setText] = useState('');
  const [hideResult, setHideResult] = useState(false);
  const chatEnd = useRef<HTMLDivElement>(null);
  const { you, white, black } = g.info;
  // la musique « Match » suit aussi les parties en ligne
  useMatchMusic({ fen: g.state?.fen, plies: g.moves.length, check: !!g.state?.check && !g.result,
    myClock: g.info.base > 0 && you && g.phase === 'playing' ? g.clocks[you] : undefined, myColor: you ?? undefined, finished: !!g.result });
  const review = useReview(g.moves);
  const sound = useSound();
  const [drawing, setDrawing] = useState(false);
  const [sideTab, setSideTab] = useState<'chat' | 'notes'>('chat');
  const [reporting, setReporting] = useState(false);
  // coach après la partie : analyse avec le moteur de la page (pas d'aide pendant une partie contre un vrai joueur)
  const [coachEngine, setCoachEngine] = useState<Engine | null>(null);
  useEffect(() => { enginePromise.then(setCoachEngine); }, []);
  const [coachArrow, setCoachArrow] = useState<{ ply: number; uci: string } | null>(null);
  const noteKey = `shmd.notes.${setup.code}`;
  const [notes, setNotes] = useState(() => { try { return localStorage.getItem(noteKey) ?? ''; } catch { return ''; } });
  const saveNotes = (t: string) => { setNotes(t); try { localStorage.setItem(noteKey, t); } catch { /* navigation privée */ } };
  const outcome: Outcome = !g.result || g.result.aborted ? null : g.result.winner === null ? 'draw' : !you || g.result.winner === you ? 'win' : 'loss';
  useGameSounds(g.phase === 'playing' || g.phase === 'over' ? g.state?.san : undefined, outcome);

  useEffect(() => { if (you) setFlipped(you === 'b'); }, [you]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: 'nearest' }); }, [g.chat]);
  useEffect(() => { if (g.phase === 'playing') setHideResult(false); }, [g.phase]);
  // nouvel Elo et statistiques après la partie
  useEffect(() => { if (g.result && !g.result.aborted) refreshAccount(); }, [g.result]);

  if (g.phase === 'error') {
    return (
      <main className="online-msg">
        <div className="panel dialog">
          <div className="result-icon">🔍</div>
          <h2>Oups</h2>
          <p className="muted">{g.error}</p>
          <div className="dialog-buttons"><button className="btn" onClick={onHome}>Accueil</button>
            <button className="btn btn-gold" onClick={onNewGame}>Nouvelle partie</button></div>
        </div>
      </main>
    );
  }

  if (g.phase === 'connecting' || g.phase === 'waiting' || !g.state) {
    const copy = () => navigator.clipboard?.writeText(setup.code).then(() => toast('Code copié !', 'ok'));
    return (
      <main className="online-msg">
        <div className="panel dialog waiting">
          {g.phase === 'waiting' ? (
            <>
              <h2>En attente de ton ami</h2>
              <p className="muted">Donne-lui ce code. Il le tape dans « Jouer → En ligne → Rejoindre ».</p>
              <button className="code-big" onClick={copy} title="Copier">{setup.code}<small>Copier</small></button>
              <p className="muted">{cadence(g.info.base, g.info.inc)} · partie amicale (sans Elo)</p>
              <div className="spinner" />
            </>
          ) : (
            <><div className="spinner" /><p className="muted">Connexion à la partie…</p></>
          )}
          <button className="btn" onClick={onHome}>Annuler</button>
        </div>
      </main>
    );
  }

  const bottom: Color = flipped ? 'b' : 'w';
  const top: Color = bottom === 'w' ? 'b' : 'w';
  const playerOf = (c: Color) => (c === 'w' ? white : black);
  const running = (c: Color) => g.phase === 'playing' && g.moves.length >= 2 && g.state!.turn === c;
  const myTurn = g.phase === 'playing' && g.state.turn === you;

  const card = (c: Color) => {
    const p = playerOf(c);
    const avatar = p ? itemById(p.avatar)?.avatar ?? '♞' : '?';
    const frame = p ? itemById(p.frame)?.frame ?? 'none' : 'none';
    return (
      <div className={`player-card ${running(c) || (g.phase === 'playing' && g.moves.length < 2 && g.state!.turn === c) ? 'active' : ''}`}>
        <Avatar emoji={avatar} frame={frame} size={42} />
        <div className="pc-name">
          <b>{p?.name ?? '…'} {c === you && <span className="you-tag">toi</span>}</b>
          <small>{g.info.rated ? `${p?.elo ?? ''} Elo` : 'Amicale'} · {c === 'w' ? 'Blancs' : 'Noirs'}
            {g.away.includes(c) && <span className="away-tag"> · déconnecté</span>}</small>
        </div>
        {g.reaction && g.reaction.from === c && <span key={g.reaction.id} className="reaction-bubble">{g.reaction.emoji}</span>}
        {g.info.base > 0 && (
          <span className={`clock ${running(c) ? 'on' : ''} ${g.clocks[c] < 20000 ? 'low' : ''}`}>{formatClock(g.clocks[c])}</span>
        )}
      </div>
    );
  };

  let status = g.phase === 'over' ? 'Partie terminée' : myTurn ? 'À toi de jouer' : you ? 'Ton adversaire réfléchit…' : 'Tu regardes la partie';
  if (g.phase === 'playing' && g.moves.length < 2 && myTurn) status = 'À toi de jouer (45 s pour le premier coup)';
  if (g.state.check && g.phase === 'playing') status += ' — Échec !';
  if (review.past) status = 'Tu revois la partie (⏭ pour revenir)';
  const shown = review.state ?? g.state;
  const opp: Color | null = you ? (you === 'w' ? 'b' : 'w') : null;

  const r = g.result;
  const myDelta = r?.delta && you ? r.delta[you] : 0;
  const win = r && you ? (r.winner === null ? null : r.winner === you) : null;
  const title = !r ? '' : r.aborted ? 'Partie annulée' : r.winner === null ? 'Match nul' : !you ? t('Les {side} gagnent', { side: t(r.winner === 'w' ? 'Blancs' : 'Noirs') }) : win ? 'Victoire !' : 'Défaite';

  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) { g.say(text); setText(''); }
  };

  return (
    <main className="game online">
      <section className="game-center">
        {card(top)}
        <div className="board-area">
          <BoardView view={view} fen={shown.fen} legal={myTurn && !review.past ? shown.legal : []} lastMove={review.lastMove} drawing={drawing}
                     hint={review.past && coachArrow && coachArrow.ply === review.at ? coachArrow.uci : null} check={shown.check} flipped={flipped} interactive={myTurn && !review.past} onMove={g.play} />
        </div>
        {card(bottom)}
      </section>

      <aside className="game-side">
        <div className="status panel">
          {status}
          <small className="muted">{g.info.rated ? 'Classée' : 'Amicale'} · {cadence(g.info.base, g.info.inc)}{g.reconnecting && ' · reconnexion…'}</small>
        </div>

        {g.drawOffer && opp && g.drawOffer === opp && g.phase === 'playing' && (
          <div className="offer panel">
            <span>🤝 Ton adversaire propose la nulle.</span>
            <div><button className="btn" onClick={g.declineDraw}>Refuser</button>
              <button className="btn btn-gold" onClick={g.offerDraw}>Accepter</button></div>
          </div>
        )}
        {g.takeback && opp && g.takeback === opp && g.phase === 'playing' && (
          <div className="offer panel">
            <span>↶ Ton adversaire veut reprendre son coup.</span>
            <div><button className="btn" onClick={g.declineTakeback}>Refuser</button>
              <button className="btn btn-gold" onClick={g.askTakeback}>Accepter</button></div>
          </div>
        )}
        {opp && g.away.includes(opp) && g.phase === 'playing' && (
          <div className="offer panel warn">⚠️ Ton adversaire s&apos;est déconnecté. S&apos;il ne revient pas dans 60 s, tu gagnes.</div>
        )}

        {white && black && <Versus left={playerOf(bottom)!.name} right={playerOf(top)!.name} score={[g.score[bottom], g.score[top]]} />}
        <MoveList san={g.state.san} at={review.at} go={review.go} />
        {g.phase === 'over' && !g.result?.aborted && g.moves.length >= 2 && (
          <CoachPanel engine={coachEngine} moves={g.moves} san={g.state.san} color={you} finished resultText={title} startSignal={0}
                      onShow={(ply, best) => { setCoachArrow(best ? { ply, uci: best } : null); review.go(ply); }} />
        )}

        <div className="chat panel">
          {you && (
            <div className="side-tabs">
              <button className={sideTab === 'chat' ? 'on' : ''} onClick={() => setSideTab('chat')}>Discussion</button>
              <button className={sideTab === 'notes' ? 'on' : ''} onClick={() => setSideTab('notes')}>Notes</button>
              <button className="report-opp" title="Signaler l’adversaire" onClick={() => setReporting(true)}>🚩</button>
            </div>
          )}
          {sideTab === 'notes' ? (
            <textarea className="notes" value={notes} maxLength={2000} placeholder="Tes notes sur cette partie. Toi seul les vois."
                      onChange={(e) => saveNotes(e.target.value)} />
          ) : <>
          <div className="chat-lines">
            {g.chat.length === 0 && <span className="muted">Dis bonjour à ton adversaire 👋</span>}
            {g.chat.map((l, i) => (
              <p key={i} className={l.from === you ? 'mine' : ''} translate="no"><b>{playerOf(l.from)?.name ?? '?'}</b> {l.text}</p>
            ))}
            <div ref={chatEnd} />
          </div>
          {you && (
            <>
              <div className="reactions">
                {REACTIONS.map((e) => <button key={e} onClick={() => g.react(e)}>{e}</button>)}
              </div>
              <div className="quick">
                {QUICK.map((q, i) => <button key={q} onClick={() => g.quick(i)}>{q}</button>)}
              </div>
              <form onSubmit={submitChat}>
                <input value={text} maxLength={140} placeholder="Message…" onChange={(e) => setText(e.target.value)} />
                <button className="btn btn-violet">➤</button>
              </form>
            </>
          )}
          </>}
        </div>

        {reporting && you && (() => {
          const opp = playerOf(you === 'w' ? 'b' : 'w');
          if (!opp) return null;
          const said = g.chat.filter((l) => l.from !== you).slice(-3).map((l) => l.text).join(' | ');
          return <ReportDialog id={opp.id} name={opp.name} excerpt={said || undefined} onClose={() => setReporting(false)} />;
        })()}

        <div className="actions">
          <button className="btn" onClick={g.offerDraw} disabled={g.phase !== 'playing' || !you || g.drawOffer === you}>½ Nulle</button>
          <button className="btn" onClick={() => setConfirmResign(true)} disabled={g.phase !== 'playing' || !you}>⚑ Abandonner</button>
          <button className="btn" onClick={g.takeback === you ? g.declineTakeback : g.askTakeback}
                  disabled={g.phase !== 'playing' || !you || g.moves.length < (you === 'w' ? 1 : 2) || (!!opp && g.takeback === opp)}
                  title="Ton adversaire doit accepter">{you && g.takeback === you ? '✕ Demande envoyée' : '↶ Reprendre'}</button>
          <button className="btn" onClick={() => setFlipped((f) => !f)}>⇅ Retourner</button>
          <button className={`btn ${drawing ? 'on' : ''}`} onClick={() => setDrawing((d) => !d)} disabled={view === '3d'}
                  title="Dessiner des flèches (ou clic droit sur le plateau)">↗ Flèches</button>
          <button className="btn" onClick={sound.toggle}>{SoundLabel(sound.enabled)}</button>
          <ViewToggle view={view} toggle={toggle} />
        </div>
        <MusicPlayer />
        {g.phase === 'over' && (
          <div className="actions">
            <button className="btn btn-gold" onClick={g.rematch} disabled={!you || g.rematchOffer === you}>
              {g.rematchOffer === opp ? 'Accepter la revanche' : g.rematchOffer === you ? 'Revanche proposée…' : '↻ Revanche'}
            </button>
            <button className="btn btn-violet" onClick={onNewGame}>Nouvelle partie</button>
          </div>
        )}
      </aside>

      {confirmResign && (
        <div className="overlay" onClick={() => setConfirmResign(false)}>
          <div className="dialog panel" onClick={(e) => e.stopPropagation()}>
            <h2>Abandonner ?</h2>
            <p className="muted">La partie sera perdue{g.info.rated ? ' et ton Elo baissera' : ''}.</p>
            <div className="dialog-buttons">
              <button className="btn" onClick={() => setConfirmResign(false)}>Continuer</button>
              <button className="btn btn-gold" onClick={() => { setConfirmResign(false); g.resign(); }}>Abandonner</button>
            </div>
          </div>
        </div>
      )}

      {r && win && <VictoryEffect kind={look.victory} />}
      {r && !hideResult && (
        <div className="overlay" onClick={() => setHideResult(true)}>
          <div className={`dialog result panel ${win ? 'win' : ''}`} onClick={(e) => e.stopPropagation()}>
            <div className="result-icon">{r.aborted ? '⏸️' : win ? '🏆' : win === false ? '💔' : '🤝'}</div>
            <h2>{title}</h2>
            <p className="muted">{r.reason.charAt(0).toUpperCase() + r.reason.slice(1)}.</p>
            {you && !r.aborted && (
              <div className="rewards">
                {g.info.rated && <span className={myDelta >= 0 ? 'up' : 'down'}>{myDelta >= 0 ? '+' : ''}{myDelta} Elo</span>}
                <span>+{r.coins} 🪙</span>
                <span>+{r.xp} XP</span>
              </div>
            )}
            <div className="dialog-buttons">
              <button className="btn" onClick={() => setHideResult(true)}>Voir la partie</button>
              <button className="btn btn-gold" onClick={() => { setHideResult(true); g.rematch(); }} disabled={!you}>Revanche</button>
            </div>
            <button className="auth-later" onClick={onHome}>Retour à l&apos;accueil</button>
          </div>
        </div>
      )}
    </main>
  );
}
