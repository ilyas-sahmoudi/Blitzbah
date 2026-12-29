import { useEffect, useMemo, useRef, useState } from 'react';
import { BoardView, useBoardView, ViewToggle } from '../components/BoardView';
import { toast } from '../components/Toast';
import { askAI } from '../engine/ai';
import type { Engine } from '../engine/wasm';
import { enginePromise } from '../game/useGame';
import { RUSH_TIME } from '../../../shared/economy';
import { useProfile } from '../store/profile';
import { loadPuzzles, puzzleOfDay, type Puzzle } from '../store/puzzles';
import { act } from '../store/wallet';
import './Puzzles.css';

const REWARD: Record<number, number> = { 1: 5, 2: 10, 3: 15 };

// ---------- Résolution d'un puzzle ----------
// L'attaquant doit garder un mat forcé ; le moteur joue la défense.
function PuzzleBoard({ puzzle, onDone, compact = false }: {
  puzzle: Puzzle; onDone: (ok: boolean, line: string[]) => void; compact?: boolean;
}) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [moves, setMoves] = useState(puzzle.moves);
  const [status, setStatus] = useState<'play' | 'wait' | 'wrong' | 'solved' | 'failed'>('play');
  const [hint, setHint] = useState<string | null>(null);
  const [errors, setErrors] = useState(0);
  const path = useRef(true);                    // encore sur la ligne prévue ?
  const { view, toggle } = useBoardView();
  useEffect(() => { enginePromise.then(setEngine); }, []);
  useEffect(() => { setMoves(puzzle.moves); setStatus('play'); setHint(null); setErrors(0); path.current = true; }, [puzzle]);

  const state = useMemo(() => engine?.gameState(moves) ?? null, [engine, moves]);
  const attacker = puzzle.moves.length % 2 === 0 ? 'w' : 'b';
  const step = moves.length - puzzle.moves.length;     // demi-coups joués depuis le début
  const left = puzzle.mate - Math.floor(step / 2);       // coups de l'attaquant restants

  const play = async (uci: string) => {
    if (!engine || status !== 'play') return;
    const next = [...moves, uci];
    setMoves(next); setHint(null);
    const st = engine.gameState(next);
    if (st.status === 'checkmate') { setStatus('solved'); onDone(true, next.slice(puzzle.moves.length)); return; }
    let reply: string | null = null;
    if (path.current && puzzle.solution[step] === uci) reply = puzzle.solution[step + 1] ?? null;
    else if (left > 1 && st.status === 'ongoing') {
      setStatus('wait');
      const r = await askAI(next, 4);             // le défenseur est-il toujours maté à temps ? (Confirmé, 3 demi-coups)
      if (r.mate < 0 && -r.mate <= left - 1) { reply = r.move; path.current = false; }
    }
    if (!reply) {
      setStatus('wrong');
      setErrors((e) => e + 1);
      setTimeout(() => { setMoves(moves); setStatus(compact ? 'failed' : 'play'); if (compact) onDone(false, []); }, 700);
      return;
    }
    setStatus('wait');
    setTimeout(() => { setMoves([...next, reply!]); setStatus('play'); }, 450);
  };

  const showHint = async () => {
    if (path.current) setHint(puzzle.solution[step]);
    else setHint((await askAI(moves, 4)).move);
  };
  const giveUp = () => { setMoves([...puzzle.moves, ...puzzle.solution]); setStatus('failed'); onDone(false, []); };

  if (!state) return <div className="spinner center" />;
  const label = status === 'solved' ? '✅ Bravo, c\u2019est mat !' : status === 'failed' ? 'Voici la solution.' :
    status === 'wrong' ? '❌ Pas ce coup-là…' : status === 'wait' ? '…' :
    `${attacker === 'w' ? 'Blancs' : 'Noirs'} jouent et font mat en ${left}`;
  return (
    <div className={`puzzle-play ${compact ? 'compact' : ''}`}>
      <div className={`puzzle-status panel ${status}`}>{label}{errors > 0 && status === 'play' && <small> · {errors} erreur{errors > 1 ? 's' : ''}</small>}</div>
      <div className="board-area">
        <BoardView view={view} fen={state.fen} legal={status === 'play' ? state.legal : []} lastMove={moves[moves.length - 1]}
                   hint={hint} check={state.check} flipped={attacker === 'b'} interactive={status === 'play'} onMove={play} />
      </div>
      {!compact && (
        <div className="puzzle-actions">
          <button className="btn" onClick={showHint} disabled={status !== 'play'}>💡 Indice</button>
          <button className="btn" onClick={giveUp} disabled={status !== 'play'}>Solution</button>
          <ViewToggle view={view} toggle={toggle} />
        </div>
      )}
    </div>
  );
}

// ---------- Puzzle Rush ----------
function Rush({ all, onExit }: { all: Puzzle[]; onExit: () => void }) {
  const profile = useProfile();
  const pool = useMemo(() => all.filter((p) => p.mate <= 2).sort(() => Math.random() - 0.5)
    .sort((a, b) => a.mate - b.mate), [all]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [end, setEnd] = useState(Date.now() + RUSH_TIME * 1000);
  const [now, setNow] = useState(Date.now());
  const [over, setOver] = useState(false);
  const best = profile.progress?.total.rushBest ?? 0;
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, []);
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  useEffect(() => { if (!over && (left === 0 || lives === 0)) finish(); });   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { act({ type: 'rush-start' }); }, []);
  const finish = () => { setOver(true); act({ type: 'rush-end' }); };
  const done = (ok: boolean, line: string[]) => {
    const p = pool[i];
    if (ok) { setScore((s) => s + 1); act({ type: 'puzzle', id: p.id, mate: p.mate, rush: true }, { line }); }
    else setLives((l) => l - 1);
    setTimeout(() => setI((x) => (x + 1) % pool.length), ok ? 500 : 900);
  };
  const restart = () => { act({ type: 'rush-start' }); setI((x) => (x + 1) % pool.length); setScore(0); setLives(3); setEnd(Date.now() + RUSH_TIME * 1000); setOver(false); };

  return (
    <div className="rush">
      <div className="rush-bar panel">
        <span className="rush-score">⚡ {score}</span>
        <span>{'❤️'.repeat(lives)}{'🖤'.repeat(3 - lives)}</span>
        <span className={`rush-time ${left < 20 ? 'low' : ''}`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
        <button className="btn" onClick={onExit}>Quitter</button>
      </div>
      {!over && pool[i] && <PuzzleBoard key={pool[i].id + score + lives} puzzle={pool[i]} onDone={done} compact />}
      {over && (
        <div className="overlay">
          <div className="dialog panel">
            <div className="result-icon">⚡</div>
            <h2>{score} puzzle{score > 1 ? 's' : ''} !</h2>
            <p className="muted">{score > best ? 'Nouveau record !' : `Ton record : ${Math.max(best, score)}`}</p>
            <div className="rewards"><span>+{score * 3} 🪙</span><span>+{score * 4} XP</span></div>
            <div className="dialog-buttons">
              <button className="btn" onClick={onExit}>Retour</button>
              <button className="btn btn-gold" onClick={restart}>Rejouer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Page ----------
type Mode = { kind: 'list' } | { kind: 'one'; puzzle: Puzzle; daily?: boolean } | { kind: 'rush' };

export function Puzzles() {
  const profile = useProfile();
  const [all, setAll] = useState<Puzzle[]>([]);
  const [daily, setDaily] = useState<Puzzle | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [filter, setFilter] = useState<number | 'own'>(1);
  useEffect(() => { loadPuzzles().then(setAll); puzzleOfDay().then(setDaily); }, []);
  const solved = new Set(profile.solved ?? []);
  const today = new Date().toISOString().slice(0, 10);
  const dailyId = daily ? `${daily.id}@${today}` : '';
  const mine = profile.myPuzzles ?? [];

  const solvedOne = (p: Puzzle, isDaily: boolean) => async (ok: boolean, line: string[]) => {
    if (!ok || solved.has(isDaily ? dailyId : p.id)) return;
    const gain = await act({ type: 'puzzle', id: p.id, mate: p.mate, daily: isDaily }, { line, daily: isDaily });
    if (gain) toast(`+${gain.coins} 🪙${gain.gems ? ` +${gain.gems} 💎` : ''}`, 'ok');
  };

  if (mode.kind === 'rush') return <main className="puzzles"><Rush all={all} onExit={() => setMode({ kind: 'list' })} /></main>;
  if (mode.kind === 'one') {
    const list = filter === 'own' ? mine : all.filter((p) => p.mate === filter);
    const nextP = list.find((p) => !solved.has(p.id) && p.id !== mode.puzzle.id);
    return (
      <main className="puzzles">
        <div className="puzzle-top">
          <button className="btn" onClick={() => setMode({ kind: 'list' })}>← Puzzles</button>
          <b>{mode.daily ? 'Puzzle du jour' : mode.puzzle.own ? 'Tiré de tes parties' : `Mat en ${mode.puzzle.mate}`}</b>
          {!mode.daily && nextP && <button className="btn btn-violet" onClick={() => setMode({ kind: 'one', puzzle: nextP })}>Suivant →</button>}
        </div>
        <PuzzleBoard key={mode.puzzle.id} puzzle={mode.puzzle} onDone={solvedOne(mode.puzzle, !!mode.daily)} />
      </main>
    );
  }

  const list = filter === 'own' ? mine : all.filter((p) => p.mate === filter);
  return (
    <main className="puzzles">
      <section className="puzzle-hero">
        <div className="hero-card panel" onClick={() => daily && setMode({ kind: 'one', puzzle: daily, daily: true })}>
          <span className="kicker">Puzzle du jour</span>
          <h2>{daily ? `Mat en ${daily.mate}` : '…'}</h2>
          <p className="muted">{solved.has(dailyId) ? '✅ Résolu aujourd\u2019hui' : '+30 🪙 et +1 💎 à la clé'}</p>
          <button className="btn btn-gold">{solved.has(dailyId) ? 'Revoir' : 'Jouer'}</button>
        </div>
        <div className="hero-card panel rush-card" onClick={() => all.length && setMode({ kind: 'rush' })}>
          <span className="kicker violet">Puzzle Rush</span>
          <h2>3 minutes, 3 vies</h2>
          <p className="muted">Record : {profile.progress?.total.rushBest ?? 0}</p>
          <button className="btn btn-gold">C&apos;est parti</button>
        </div>
      </section>

      <nav className="shop-cats">
        {[1, 2, 3].map((n) => {
          const set = all.filter((p) => p.mate === n);
          return (
            <button key={n} className={`cat ${filter === n ? 'active' : ''}`} onClick={() => setFilter(n)}>
              Mat en {n} <small>{set.filter((p) => solved.has(p.id)).length}/{set.length}</small>
            </button>
          );
        })}
        <button className={`cat ${filter === 'own' ? 'active' : ''}`} onClick={() => setFilter('own')}>
          Tes parties <small>{mine.length}</small>
        </button>
      </nav>

      {list.length === 0 ? (
        <p className="muted empty">{filter === 'own' ? 'Gagne (ou perds !) une partie par mat : le dernier coup deviendra un puzzle ici.' : 'Chargement…'}</p>
      ) : (
        <section className="puzzle-grid">
          {list.map((p, k) => (
            <button key={p.id} className={`puzzle-tile ${solved.has(p.id) ? 'done' : ''}`} onClick={() => setMode({ kind: 'one', puzzle: p })}>
              <b>{k + 1}</b><small>{solved.has(p.id) ? '✓' : `+${REWARD[p.mate]} 🪙`}</small>
            </button>
          ))}
        </section>
      )}
    </main>
  );
}
