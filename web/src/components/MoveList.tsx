import { useEffect, useMemo, useRef, useState } from 'react';
import { enginePromise } from '../game/useGame';
import type { Engine } from '../engine/wasm';
import './MoveList.css';

// Revoir la partie coup par coup, sans rien changer à la partie en cours.
// at = nombre de coups affichés ; un nouveau coup ramène toujours à la position actuelle.
export function useReview(moves: string[]) {
  const [ply, setPly] = useState<{ n: number; of: string[] } | null>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  useEffect(() => { enginePromise.then(setEngine); }, []);
  const at = ply && ply.of === moves ? ply.n : moves.length;
  const past = at < moves.length;
  const state = useMemo(() => (past && engine ? engine.gameState(moves.slice(0, at)) : null), [past, engine, moves, at]);
  const go = (n: number) => setPly({ n: Math.max(0, Math.min(moves.length, n)), of: moves });

  const now = useRef({ go, at });
  now.current = { go, at };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, textarea, select')) return;
      const n = now.current.at;
      const to = ({ ArrowLeft: n - 1, ArrowRight: n + 1, Home: 0, End: Infinity } as Record<string, number>)[e.key];
      if (to === undefined) return;
      e.preventDefault();
      now.current.go(to);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  return { at, past, state, go, lastMove: at > 0 ? moves[at - 1] : undefined };
}

export function MoveList({ san, at, go }: { san: string[]; at: number; go: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // on fait défiler la liste seule, jamais la page
    const el = box.current, cur = el?.querySelector<HTMLElement>('.last');
    if (el) el.scrollTop = cur ? cur.offsetTop - el.clientHeight / 2 : 0;
  }, [at, san.length]);
  const end = san.length;
  return (
    <div className="move-box panel">
      <div className="move-nav">
        <button onClick={() => go(0)} disabled={at === 0} aria-label="Début de la partie">⏮</button>
        <button onClick={() => go(at - 1)} disabled={at === 0} aria-label="Coup précédent">◀</button>
        <button onClick={() => go(at + 1)} disabled={at === end} aria-label="Coup suivant">▶</button>
        <button onClick={() => go(end)} disabled={at === end} aria-label="Position actuelle">⏭</button>
      </div>
      <div className="moves" ref={box}>
        {end === 0 ? <span className="muted">La partie commence…</span> : san.map((m, i) => (
          <button key={i} className={i === at - 1 ? 'last' : ''} onClick={() => go(i + 1)}>
            {i % 2 === 0 && <i>{i / 2 + 1}.</i>}{m}
          </button>
        ))}
      </div>
    </div>
  );
}

// Score entre les deux joueurs, comme sous l'échiquier d'un club.
export function Versus({ left, right, score }: { left: string; right: string; score: [number, number] }) {
  const show = (n: number) => String(n).replace('.5', '½').replace(/^0½/, '½');
  return (
    <div className="versus panel" title="Score entre vous">
      <span>{left}</span><b>{show(score[0])} – {show(score[1])}</b><span>{right}</span>
    </div>
  );
}
