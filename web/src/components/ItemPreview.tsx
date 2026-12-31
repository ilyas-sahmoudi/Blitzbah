import { useEffect, useState } from 'react';
import { Avatar } from './Avatar';
import { useCosmetics, type Item } from '../store/shop';
import '../styles/cosmetics.css';

// Aperçus des objets (boutique, roue de la chance)
// Petit plateau d'aperçu (2 × 2 ou 4 × 4 cases)
function MiniBoard({ item }: { item: Item }) {
  const look = useCosmetics();
  const board = item.board ?? look.board;
  const pieces = item.pieces ?? look.pieces;
  const size = item.cat === 'board' ? 4 : 2;
  const layout: Record<number, string> = size === 4 ? { 1: 'bQ', 6: 'bN', 9: 'wN', 14: 'wK' } : { 0: 'bQ', 1: 'bN', 2: 'wN', 3: 'wK' };
  return (
    <div className="mini-board" style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, borderColor: board.rim,
      background: `linear-gradient(160deg, ${board.frame[0]}, ${board.frame[1]})` }}>
      {Array.from({ length: size * size }, (_, i) => {
        const light = (Math.floor(i / size) + i) % 2 === 0;
        const code = layout[i];
        return (
          <span key={i} style={{ background: light ? board.light : board.dark }}>
            {code && <img src={`/pieces/${code}.svg`} alt="" style={{ filter: (code[0] === 'w' ? pieces.w2d : pieces.b2d) || undefined }} />}
          </span>
        );
      })}
    </div>
  );
}

function EffectPreview({ item }: { item: Item }) {
  const look = useCosmetics();
  const [n, setN] = useState(0);
  useEffect(() => { const id = setInterval(() => setN((x) => x + 1), 1400); return () => clearInterval(id); }, []);
  return (
    <div className="fx-preview" style={{ background: look.board.dark }}>
      <img src="/pieces/wN.svg" alt="" style={{ filter: look.pieces.w2d || undefined }} />
      {item.effect !== 'none' && (
        <span key={n} className={`fx fx-${item.effect}`}>
          {(item.effect === 'sparks' || item.effect === 'petals' || item.effect === 'stars') && [...Array(10)].map((_, k) => <i key={k} style={{ ['--a' as string]: `${k * 36}deg` }} />)}
        </span>
      )}
    </div>
  );
}

function VictoryPreview({ item }: { item: Item }) {
  const n = item.effect === 'fireworks' ? 4 : item.effect === 'hearts' ? 14 : 24;
  return (
    <div className="victory-preview">
      <span className="trophy">🏆</span>
      {item.effect !== 'none' && (
        <div className={`victory-fx inbox ${item.effect}`}>
          {Array.from({ length: n }, (_, i) => (
            <i key={i} style={{ left: `${(i * 41) % 100}%`, top: item.effect === 'fireworks' ? `${10 + ((i * 29) % 40)}%` : undefined,
              animationDelay: `${(i % 8) * (item.effect === 'confetti' ? 0.18 : 0.4)}s`, ['--hue' as string]: `${(i * 53) % 360}` }} />
          ))}
        </div>
      )}
    </div>
  );
}

export function Preview({ item, big = false }: { item: Item; big?: boolean }) {
  const look = useCosmetics();
  const size = big ? 110 : 76;
  switch (item.cat) {
    case 'board': case 'pieces': return <MiniBoard item={item} />;
    case 'avatar': return <Avatar emoji={item.avatar!} frame={look.frame} size={size} />;
    case 'frame': return <Avatar emoji={look.avatar} frame={item.frame} size={size} />;
    case 'effect': return <EffectPreview item={item} />;
    case 'victory': return <VictoryPreview item={item} />;
    case 'book': return <span className="book-cover">♞</span>;
  }
}

