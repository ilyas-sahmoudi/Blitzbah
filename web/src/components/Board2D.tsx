import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useCosmetics } from '../store/shop';
import { parseFen, type BoardProps } from './boardUtils';
import '../styles/cosmetics.css';
import './Board2D.css';

const FILES = 'abcdefgh';
const sq = (file: number, rank: number) => FILES[file] + (rank + 1);

// Flèches et ronds, dans un repère de 8 × 8 cases.
function Marks({ list, hint, flipped }: { list: string[]; hint?: string | null; flipped: boolean }) {
  const at = (s: string) => {
    const f = FILES.indexOf(s[0]), r = Number(s[1]) - 1;
    return flipped ? [7.5 - f, r + 0.5] : [f + 0.5, 7.5 - r];
  };
  const shape = (m: string, cls: string) => {
    const [x1, y1] = at(m), [x2, y2] = at(m.slice(2));
    if (x1 === x2 && y1 === y2) return <circle key={cls + m} className={cls} cx={x1} cy={y1} r={0.44} />;
    const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
    const p = (along: number, side: number) => `${x1 + ux * along - uy * side},${y1 + uy * along + ux * side}`;
    const neck = d - 0.42, tip = d - 0.05;
    return <polygon key={cls + m} className={cls}
      points={[p(0.12, 0.085), p(neck, 0.085), p(neck, 0.24), p(tip, 0), p(neck, -0.24), p(neck, -0.085), p(0.12, -0.085)].join(' ')} />;
  };
  if (!list.length && !hint) return null;
  return (
    <svg className="marks" viewBox="0 0 8 8" aria-hidden>
      {hint && shape(hint.slice(0, 4), 'mark hint')}
      {[...new Set(list)].map((m) => shape(m, 'mark'))}
    </svg>
  );
}

export function Board2D({ fen, legal, lastMove, hint, check, flipped, interactive, onMove, drawing = false }: BoardProps) {
  const pieces = useMemo(() => parseFen(fen), [fen]);
  const look = useCosmetics();
  const pieceFilter = (code: string) => (code[0] === 'w' ? look.pieces.w2d : look.pieces.b2d) || undefined;
  const turn = fen.split(' ')[1];
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const [drag, setDrag] = useState<{ from: string; x: number; y: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  // flèches et ronds dessinés par le joueur : « e2e4 » ou « e4e4 » pour un rond
  const [marks, setMarks] = useState<string[]>([]);
  const [line, setLine] = useState<{ from: string; to: string } | null>(null);
  useEffect(() => { setMarks([]); setLine(null); setSelected(null); setDrag(null); }, [fen]);

  // Le dernier coup glisse de sa case de départ à sa case d'arrivée (coup de l'IA, de l'adversaire,
  // ou coup joué en touchant deux cases). Pas pour un coup lâché à la souris : la pièce y est déjà.
  const dragMove = useRef(false);
  const prevPieces = useRef(pieces);
  const [slide, setSlide] = useState<{ fen: string; go: boolean; list: { to: string; dx: number; dy: number }[] } | null>(null);
  useLayoutEffect(() => {
    const before = prevPieces.current;
    prevPieces.current = pieces;
    const byDrag = dragMove.current;
    dragMove.current = false;
    if (!lastMove || byDrag || before === pieces) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const from = lastMove.slice(0, 2), to = lastMove.slice(2, 4);
    const moved = pieces[to];
    // seulement si la position vient vraiment de ce coup (pas une annulation)
    if (!moved || pieces[from] || !before[from] || before[from][0] !== moved[0]) return;
    const pos = (s: string) => { const f = FILES.indexOf(s[0]), r = Number(s[1]) - 1; return flipped ? [7 - f, r] : [f, 7 - r]; };
    const shift = (a: string, b: string) => { const [x1, y1] = pos(a), [x2, y2] = pos(b); return { to: b, dx: x1 - x2, dy: y1 - y2 }; };
    const list = [shift(from, to)];
    // roque : la tour glisse aussi
    if (moved[1] === 'K' && Math.abs(FILES.indexOf(from[0]) - FILES.indexOf(to[0])) === 2) {
      const rank = to[1], kingSide = to[0] === 'g';
      list.push(shift((kingSide ? 'h' : 'a') + rank, (kingSide ? 'f' : 'd') + rank));
    }
    setSlide({ fen, go: false, list });
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => { raf2 = requestAnimationFrame(() => setSlide((cur) => (cur && cur.fen === fen ? { ...cur, go: true } : cur))); });
    const done = setTimeout(() => setSlide((cur) => (cur && cur.fen === fen ? null : cur)), 420);
    return () => { cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); clearTimeout(done); };
  }, [fen]);   // eslint-disable-line react-hooks/exhaustive-deps
  const slideStyle = (name: string): React.CSSProperties | undefined => {
    const m = slide && slide.fen === fen ? slide.list.find((x) => x.to === name) : undefined;
    if (!m) return undefined;
    return slide!.go
      ? { transform: 'translate(0, 0)', transition: 'transform 0.3s cubic-bezier(0.25, 0.8, 0.3, 1)', zIndex: 3 }
      : { transform: `translate(${m.dx * (100 / 0.92)}%, ${m.dy * (100 / 0.92)}%)`, transition: 'none', zIndex: 3 };
  };

  const targets = useMemo(
    () => (selected ? legal.filter((m) => m.startsWith(selected)).map((m) => m.slice(2, 4)) : []),
    [selected, legal],
  );
  const kingSquare = check ? Object.keys(pieces).find((s) => pieces[s] === turn + 'K') : undefined;

  const squareAt = (clientX: number, clientY: number) => {
    const rect = boardRef.current!.getBoundingClientRect();
    let f = Math.floor(((clientX - rect.left) / rect.width) * 8);
    let r = 7 - Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (flipped) { f = 7 - f; r = 7 - r; }
    return f >= 0 && f < 8 && r >= 0 && r < 8 ? sq(f, r) : null;
  };

  const tryMove = (from: string, to: string) => {
    const options = legal.filter((m) => m.startsWith(from + to));
    if (options.length === 0) return false;
    if (options.length > 1) setPromotion({ from, to });   // promotion : choisir la pièce
    else onMove(options[0]);
    setSelected(null);
    return true;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (promotion) return;
    if (e.button === 2 || drawing) {
      const from = squareAt(e.clientX, e.clientY);
      if (from) { setLine({ from, to: from }); setDrag(null); boardRef.current!.setPointerCapture?.(e.pointerId); }
      return;
    }
    if (e.button !== 0) return;
    if (marks.length) setMarks([]);
    if (!interactive) return;
    const s = squareAt(e.clientX, e.clientY);
    if (!s) return;
    if (selected && s !== selected && tryMove(selected, s)) return;
    if (pieces[s]?.[0] === turn) {
      setSelected(s);
      setDrag({ from: s, x: e.clientX, y: e.clientY });
      (e.target as Element).setPointerCapture?.(e.pointerId);
    } else {
      setSelected(null);
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (line) {
      const to = squareAt(e.clientX, e.clientY);
      if (to && to !== line.to) setLine({ ...line, to });
      return;
    }
    if (drag) setDrag({ ...drag, x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (line) {
      const mark = line.from + line.to;
      setMarks((m) => (m.includes(mark) ? m.filter((x) => x !== mark) : [...m, mark]));   // redessiner efface
      setLine(null);
      return;
    }
    if (!drag) return;
    const s = squareAt(e.clientX, e.clientY);
    if (s && s !== drag.from) { dragMove.current = true; if (!tryMove(drag.from, s)) dragMove.current = false; }
    setDrag(null);
  };

  const cells = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const file = flipped ? 7 - col : col;
      const rank = flipped ? row : 7 - row;
      const name = sq(file, rank);
      const piece = pieces[name];
      const classes = ['cell', (file + rank) % 2 === 0 ? 'dark' : 'light'];
      if (lastMove && (lastMove.startsWith(name) || lastMove.slice(2, 4) === name)) classes.push('last');
      if (selected === name) classes.push('selected');
      if (hint && (hint.startsWith(name) || hint.slice(2, 4) === name)) classes.push('hint');
      if (kingSquare === name) classes.push('check');
      const dragging = drag?.from === name;
      cells.push(
        <div key={name} className={classes.join(' ')}>
          {targets.includes(name) && <span className={piece ? 'capture' : 'target'} />}
          {piece && <img src={`/pieces/${piece}.svg`} alt="" draggable={false} className={dragging ? 'ghost' : ''}
                         style={{ filter: pieceFilter(piece), ...slideStyle(name) }} />}
          {lastMove && name === lastMove.slice(2, 4) && look.effect !== 'none' && (
            <span key={fen} className={`fx fx-${look.effect}`}>
              {(look.effect === 'sparks' || look.effect === 'petals' || look.effect === 'stars') && [...Array(10)].map((_, k) => <i key={k} style={{ ['--a' as string]: `${k * 36}deg` }} />)}
            </span>
          )}
        </div>,
      );
    }
  }

  let floating = null;
  if (drag && boardRef.current) {
    const rect = boardRef.current.getBoundingClientRect();
    const size = rect.width / 8;
    floating = (
      <img className="floating" src={`/pieces/${pieces[drag.from]}.svg`} alt=""
           style={{ filter: pieceFilter(pieces[drag.from]), width: size * 1.1, left: drag.x - rect.left - size * 0.55, top: drag.y - rect.top - size * 0.55 }} />
    );
  }

  return (
    <div className="board-frame" style={{
      ['--sq-light' as string]: look.board.light, ['--sq-dark' as string]: look.board.dark,
      ['--fr-a' as string]: look.board.frame[0], ['--fr-b' as string]: look.board.frame[1], ['--rim' as string]: look.board.rim,
    }}>
      <div className="coords top">{[...FILES].map((f, i) => <span key={i}>{flipped ? FILES[7 - i] : f}</span>)}</div>
      <div className="coords left">{[...Array(8)].map((_, i) => <span key={i}>{flipped ? i + 1 : 8 - i}</span>)}</div>
      <div className="board" ref={boardRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
           onPointerUp={onPointerUp} onPointerCancel={() => { setLine(null); setDrag(null); }} onContextMenu={(e) => e.preventDefault()}>
        {cells}
        <Marks list={[...marks, ...(line ? [line.from + line.to] : [])]} hint={hint} flipped={flipped} />
        {floating}
        {promotion && (
          <div className="promotion" onPointerDown={(e) => e.stopPropagation()}>
            {['q', 'r', 'b', 'n'].map((p) => (
              <button key={p} onClick={() => { onMove(promotion.from + promotion.to + p); setPromotion(null); }}>
                <img src={`/pieces/${turn}${p.toUpperCase()}.svg`} alt={p} style={{ filter: pieceFilter(turn) }} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="coords right">{[...Array(8)].map((_, i) => <span key={i}>{flipped ? i + 1 : 8 - i}</span>)}</div>
      <div className="coords bottom">{[...FILES].map((f, i) => <span key={i}>{flipped ? FILES[7 - i] : f}</span>)}</div>
    </div>
  );
}
