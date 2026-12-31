import { useCosmetics } from '../store/shop';
import './FenBoard.css';

// Un échiquier d'illustration (livres) : une position FEN, avec des flèches éventuelles (« e2e4 »).
// Il prend le plateau et les pièces que le joueur a équipés.
const FILES = 'abcdefgh';
const square = (s: string) => ({ x: FILES.indexOf(s[0]), y: 8 - Number(s[1]) });

export function FenBoard({ fen, arrows = [] }: { fen: string; arrows?: string[] }) {
  const look = useCosmetics();
  const rows = fen.split(' ')[0].split('/');
  const cells: { code: string | null; light: boolean }[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { for (let k = 0; k < Number(ch); k++) { cells.push({ code: null, light: (x + y) % 2 === 0 }); x++; } }
      else { cells.push({ code: (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase(), light: (x + y) % 2 === 0 }); x++; }
    }
  });
  return (
    <div className="fen-board" style={{ background: `linear-gradient(160deg, ${look.board.frame[0]}, ${look.board.frame[1]})`, borderColor: look.board.rim }} dir="ltr">
      <div className="fen-grid">
        {cells.map((c, i) => (
          <span key={i} style={{ background: c.light ? look.board.light : look.board.dark }}>
            {c.code && <img src={`/pieces/${c.code}.svg`} alt="" draggable={false}
                            style={{ filter: (c.code[0] === 'w' ? look.pieces.w2d : look.pieces.b2d) || undefined, animationDelay: `${(i % 8) * 25 + Math.floor(i / 8) * 25}ms` }} />}
          </span>
        ))}
        {arrows.length > 0 && (
          <svg className="fen-arrows" viewBox="0 0 8 8" aria-hidden>
            <defs><marker id="fen-head" markerWidth="3" markerHeight="3" refX="1.6" refY="1.5" orient="auto"><path d="M0,0 L3,1.5 L0,3 z" /></marker></defs>
            {arrows.map((a, i) => {
              const f = square(a.slice(0, 2)), t = square(a.slice(2, 4));
              return <line key={a} x1={f.x + 0.5} y1={f.y + 0.5} x2={t.x + 0.5} y2={t.y + 0.5} markerEnd="url(#fen-head)" style={{ animationDelay: `${300 + i * 250}ms` }} />;
            })}
          </svg>
        )}
      </div>
      <div className="fen-files">{[...FILES].map((f) => <span key={f}>{f}</span>)}</div>
    </div>
  );
}
