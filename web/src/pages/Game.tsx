import { useEffect, useState } from 'react';
import { t, useLang } from '../i18n';
import { LevelPath } from '../components/LevelPath';
import { BOOKS, type BookLang } from '../data/books';
import { BoardView, useBoardView, ViewToggle } from '../components/BoardView';
import { DRAW_FROM, LEVELS, useGame, type Setup } from '../game/useGame';
import { BOT_ELO } from '../../../shared/elo';
import { useSession } from '../store/auth';
import { useProfile } from '../store/profile';
import { useCosmetics } from '../store/shop';
import { Avatar, VictoryEffect } from '../components/Avatar';
import { MoveList, useReview, Versus } from '../components/MoveList';
import { MusicPlayer } from '../components/MusicPlayer';
import { CoachPanel } from '../components/CoachPanel';
import { toast } from '../components/Toast';
import { SoundLabel, useGameSounds, useSound } from '../game/sound';
import { useMatchMusic } from '../game/matchMoment';
import './Game.css';



function formatClock(ms: number) {
  const s = Math.ceil(ms / 1000);
  if (ms < 10000) return `0:${(ms / 1000).toFixed(1).padStart(4, '0')}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function EvalBar({ score, mate, flipped }: { score: number; mate: number; flipped: boolean }) {
  // Part des blancs : 50 % à égalité, presque tout avec un mat en vue.
  const white = mate ? (mate > 0 ? 0.97 : 0.03) : 1 / (1 + Math.exp(-score / 250));
  const label = mate ? `M${Math.abs(mate)}` : (score / 100).toFixed(1);
  return (
    <div className={`evalbar ${flipped ? 'flipped' : ''}`} title="Avantage selon l'IA">
      <div className="eval-white" style={{ height: `${white * 100}%` }} />
      <span>{label}</span>
    </div>
  );
}

// Score de la série contre chaque niveau de l'IA, tant que la page reste ouverte.
const series = new Map<number, [number, number]>();

export function Game({ setup, onNewGame, onRematch, onHome, onNextLevel, onOpenBook }: {
  setup: Setup; onNewGame: () => void; onRematch: () => void; onHome: () => void;
  onNextLevel?: () => void; onOpenBook?: (id: string) => void;
}) {
  const g = useGame(setup);
  const profile = useProfile();
  const lang = useLang() as BookLang;
  // ce qui était déjà ouvert avant la partie, pour fêter ce que la victoire débloque
  const [beatenBefore] = useState(() => (profile.beaten ?? []).includes(setup.level));
  const session = useSession();
  const look = useCosmetics();
  const [flipped, setFlipped] = useState(setup.mode === 'ai' && setup.color === 'b');
  const [confirmResign, setConfirmResign] = useState(false);
  const [hideResult, setHideResult] = useState(false);
  const { view, toggle: toggleView } = useBoardView();
  const review = useReview(g.moves);
  const sound = useSound();
  const [drawing, setDrawing] = useState(false);
  const [confirmDraw, setConfirmDraw] = useState(false);
  const [coachArrow, setCoachArrow] = useState<{ ply: number; uci: string } | null>(null);
  const [coachStart, setCoachStart] = useState(0);
  const outcome = g.result?.outcome ?? null;
  useGameSounds(g.state?.san, outcome);
  // la musique suit la partie (pendule du joueur : la sienne contre l'IA, celle du trait à deux)
  const meSide = setup.mode === 'ai' ? setup.color : g.state?.turn;
  useMatchMusic({ fen: g.state?.fen, plies: g.moves.length, check: !!g.state?.check && !g.result,
    myClock: setup.base > 0 && meSide ? g.clocks[meSide] : undefined, myColor: setup.mode === 'ai' ? setup.color : undefined,
    score: setup.mode === 'ai' && !g.evaluation.mate ? g.evaluation.score : setup.mode === 'ai' && g.evaluation.mate ? (g.evaluation.mate > 0 ? 9999 : -9999) : undefined,
    finished: !!g.result });
  const [score, setScore] = useState(series.get(setup.level) ?? [0, 0] as [number, number]);
  useEffect(() => {
    if (!outcome || setup.mode !== 'ai') return;
    const [me, ai] = series.get(setup.level) ?? [0, 0];
    const next: [number, number] = outcome === 'win' ? [me + 1, ai] : outcome === 'loss' ? [me, ai + 1] : [me + 0.5, ai + 0.5];
    series.set(setup.level, next);
    setScore(next);
  }, [outcome]);   // eslint-disable-line react-hooks/exhaustive-deps


  if (!g.state) return <div className="loading">Chargement du moteur…</div>;

  const bottom: 'w' | 'b' = flipped ? 'b' : 'w';
  const top: 'w' | 'b' = bottom === 'w' ? 'b' : 'w';
  const aiName = setup.bot ? t('Bot {name}', { name: setup.bot.name }) : t('IA · {level}', { level: t(LEVELS[setup.level]) });
  const nameOf = (c: 'w' | 'b') =>
    setup.mode === 'ai' ? (c === setup.color ? profile.name : aiName) : c === 'w' ? 'Blancs' : 'Noirs';
  const avatarOf = (c: 'w' | 'b') => (setup.mode === 'ai' && c !== setup.color ? '🤖' : c === 'w' ? '♔' : '♚');
  // Après une partie contre l'IA (pas contre un bot de la partie rapide) : le chemin des niveaux
  const ladder = setup.mode === 'ai' && !setup.bot;
  const nextLevel = setup.level < LEVELS.length - 1 ? setup.level + 1 : null;
  const levelBook = BOOKS.find((b) => b.level === setup.level);
  const nowBeaten = (profile.beaten ?? []).includes(setup.level);
  const newBook = g.result?.win && levelBook && nowBeaten && !beatenBefore ? levelBook : null;
  const helpedBook = g.result?.win && g.result.helped && levelBook && !nowBeaten ? levelBook : null;
  const eloOf = (c: 'w' | 'b') => (setup.mode !== 'ai' ? null : c !== setup.color ? BOT_ELO[setup.level] : session?.user.aiElo ?? null);
  const running = (c: 'w' | 'b') => !g.result && g.moves.length > 0 && g.state!.turn === c;

  const shown = review.state ?? g.state;
  const boardProps = {
    fen: shown.fen, legal: shown.legal, lastMove: review.lastMove,
    hint: review.past ? (coachArrow && coachArrow.ply === review.at ? coachArrow.uci : null) : g.hint,
    check: shown.check, flipped, interactive: !g.result && !g.isAITurn && !review.past, onMove: g.play, drawing,
  };
  const askDraw = async () => {
    if (setup.mode === 'local') { setConfirmDraw(true); return; }
    if (!(await g.offerDraw())) toast(setup.bot ? t('{name} refuse la nulle.', { name: aiName }) : t("L'IA refuse la nulle."));
  };

  const aiThinking = (c: 'w' | 'b') => g.thinking && setup.mode === 'ai' && c !== setup.color;
  const card = (c: 'w' | 'b') => (
    <div className={`player-card ${running(c) ? 'active' : ''}`}>
      {setup.mode === 'ai' && c === setup.color
        ? <Avatar emoji={look.avatar} frame={look.frame} size={42} />
        : <span className={`pc-avatar ${aiThinking(c) ? 'thinking' : ''}`}>{avatarOf(c)}</span>}
      <div className="pc-name">
        <b>{nameOf(c)}</b>
        <small>{aiThinking(c)
          ? <span className="think">réfléchit<span className="think-dots" aria-hidden><i /><i /><i /></span></span>
          : c === 'w' ? 'Blancs' : 'Noirs'}{eloOf(c) !== null && ` · ${eloOf(c)} Elo`}</small>
      </div>
      {setup.base > 0 && (
        <span className={`clock ${running(c) ? 'on' : ''} ${g.clocks[c] < 20000 ? 'low' : ''}`}>{formatClock(g.clocks[c])}</span>
      )}
    </div>
  );

  let status = g.state.turn === 'w' ? 'Aux Blancs de jouer' : 'Aux Noirs de jouer';
  if (setup.mode === 'ai') status = g.isAITurn ? (setup.bot ? t('{name} réfléchit…', { name: aiName }) : t("L'IA réfléchit…")) : 'À vous de jouer';
  if (g.state.check && !g.result) status += ' — Échec !';
  if (review.past) status = 'Tu revois la partie (⏭ pour revenir)';

  return (
    <main className="game">
      {setup.mode === 'ai' && <EvalBar score={g.evaluation.score} mate={g.evaluation.mate} flipped={flipped} />}
      <section className="game-center">
        {card(top)}
        <div className="board-area">
          <BoardView view={view} {...boardProps} />
        </div>
        {card(bottom)}
      </section>

      <aside className="game-side">
        <div className="status panel">{status}</div>
        {setup.mode === 'ai' && <Versus left={profile.name} right={setup.bot ? `🤖 ${setup.bot.name}` : 'IA'} score={score} />}
        <MoveList san={g.state.san} at={review.at} go={review.go} />
        <CoachPanel engine={g.engine} moves={g.moves} san={g.state.san} color={setup.mode === 'ai' ? setup.color : null}
                    finished={!!g.result} resultText={g.result ? `${g.result.title} — ${g.result.text}` : ''} startSignal={coachStart}
                    onShow={(ply, best) => { setCoachArrow(best ? { ply, uci: best } : null); review.go(ply); }}
                    onTip={setup.mode === 'ai' ? g.requestTip : undefined} />
        <div className="actions">
          <button className="btn" onClick={g.undo} disabled={g.moves.length === 0 || !!g.result}>↶ Annuler</button>
          <button className="btn" onClick={g.requestHint} disabled={setup.mode !== 'ai' || g.isAITurn || !!g.result}>✦ Conseil</button>
          <button className="btn" onClick={() => setFlipped((f) => !f)}>⇅ Retourner</button>
          <button className="btn" onClick={() => setConfirmResign(true)} disabled={!!g.result}>⚑ Abandonner</button>
          <button className="btn" onClick={askDraw} disabled={!g.canDraw || g.isAITurn}
                  title={setup.mode === 'ai' && g.moves.length < DRAW_FROM ? `Possible après ${DRAW_FROM / 2} coups` : ''}>½ Nulle</button>
          <button className={`btn ${drawing ? 'on' : ''}`} onClick={() => setDrawing((d) => !d)} disabled={view === '3d'}
                  title="Dessiner des flèches (ou clic droit sur le plateau)">↗ Flèches</button>
          <button className="btn" onClick={sound.toggle}>{SoundLabel(sound.enabled)}</button>
          <ViewToggle view={view} toggle={toggleView} />
        </div>
        <MusicPlayer />
        {g.result && <button className="btn btn-gold" onClick={onRematch}>↻ Revanche</button>}
        <button className="btn btn-violet" onClick={onNewGame}>Nouvelle partie</button>
        <p className="help muted">Conseil ou annulation : la moitié des jetons seulement{setup.mode === 'ai' && session ? ', et la partie ne compte pas pour ton Elo' : ''}.
          {view === '3d' && <><br />La 3D demande plus à l'appareil : sur un téléphone, la 2D est plus fluide.</>}</p>
      </aside>

      {confirmResign && (
        <div className="overlay" onClick={() => setConfirmResign(false)}>
          <div className="dialog panel" onClick={(e) => e.stopPropagation()}>
            <h2>Abandonner ?</h2>
            <p className="muted">La partie sera perdue.</p>
            <div className="dialog-buttons">
              <button className="btn" onClick={() => setConfirmResign(false)}>Continuer</button>
              <button className="btn btn-gold" onClick={() => { setConfirmResign(false); g.resign(); }}>Abandonner</button>
            </div>
          </div>
        </div>
      )}

      {confirmDraw && (
        <div className="overlay" onClick={() => setConfirmDraw(false)}>
          <div className="dialog panel" onClick={(e) => e.stopPropagation()}>
            <h2>Match nul ?</h2>
            <p className="muted">Les deux joueurs doivent être d&apos;accord.</p>
            <div className="dialog-buttons">
              <button className="btn" onClick={() => setConfirmDraw(false)}>Continuer</button>
              <button className="btn btn-gold" onClick={() => { setConfirmDraw(false); g.offerDraw(); }}>Nulle</button>
            </div>
          </div>
        </div>
      )}

      {g.result?.win && !hideResult && <VictoryEffect kind={look.victory} />}
      {g.result && !hideResult && (
        <div className="overlay">
          <div className={`dialog result panel ${g.result.win ? 'win' : ''}`}>
            <div className="result-icon">{g.result.win ? '🏆' : g.result.win === false ? '💔' : '🤝'}</div>
            <h2>{g.result.win ? 'Victoire !' : g.result.win === false ? 'Défaite' : g.result.title}</h2>
            <p className="muted">{g.result.text}</p>
            {setup.mode === 'ai' && (
              <div className="rewards">
                {g.result.elo?.rated && <span className={g.result.elo.delta >= 0 ? 'up' : 'down'}>{g.result.elo.delta >= 0 ? '+' : ''}{g.result.elo.delta} Elo</span>}
                <span>+{g.result.coins} 🪙</span>
                <span>+{g.result.xp} XP</span>
              </div>
            )}
            {g.result.elo && <p className="muted">{g.result.elo.rated ? `Ton Elo : ${g.result.elo.elo}` : `Partie non classée, ton Elo reste à ${g.result.elo.elo}`}</p>}
            {ladder && <LevelPath level={setup.level} beaten={profile.beaten ?? []} won={!!g.result.win} />}
            {ladder && newBook && (
              <div className="unlock-card">
                <span className="uc-icon">{newBook.icon}</span>
                <span className="uc-text"><b>Nouveau livre ouvert !</b><small>« {newBook.title[lang]} »</small></span>
                {onOpenBook && <button className="btn btn-gold" onClick={() => onOpenBook(newBook.id)}>Lire</button>}
              </div>
            )}
            {ladder && helpedBook && (
              <div className="unlock-card soft">
                <span className="uc-icon">🔒</span>
                <span className="uc-text"><small>{t('Gagne sans conseil ni coup annulé pour ouvrir le livre « {title} ».', { title: helpedBook.title[lang] })}</small></span>
              </div>
            )}
            {ladder && g.result.win && setup.level === LEVELS.length - 1 && <p className="all-beaten">🏅 Tu as battu le dernier niveau de l&apos;IA !</p>}
            {ladder && g.result.win && nextLevel !== null && onNextLevel && (
              <button className="btn btn-gold next-level" onClick={onNextLevel}>
                {t('Niveau suivant : IA {level}', { level: t(LEVELS[nextLevel]) })} <span className="arrow-fwd">➜</span>
              </button>
            )}
            <div className="dialog-buttons">
              <button className="btn" onClick={() => setHideResult(true)}>Voir la partie</button>
              <button className="btn btn-violet" onClick={() => { setHideResult(true); setCoachStart((n) => n + 1); }}>🎓 Analyse du coach</button>
              <button className={`btn ${ladder && g.result.win && nextLevel !== null ? '' : 'btn-gold'}`} onClick={onRematch}>↻ Revanche</button>
            </div>
            <button className="auth-later" onClick={onHome}>Retour à l&apos;accueil</button>
          </div>
        </div>
      )}
    </main>
  );
}
