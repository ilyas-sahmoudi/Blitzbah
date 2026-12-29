export interface BoardProps {
  fen: string;
  legal: string[];
  lastMove?: string;
  hint?: string | null;
  check: boolean;
  flipped: boolean;
  interactive: boolean;
  onMove: (uci: string) => void;
  drawing?: boolean;       // le doigt ou la souris dessine des flèches au lieu de jouer (2D)
}

const FILES = 'abcdefgh';

// Lit la partie « placement » d'une FEN : { e1: 'wK', ... }
export function parseFen(fen: string): Record<string, string> {
  const pieces: Record<string, string> = {};
  fen.split(' ')[0].split('/').forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { file += Number(ch); continue; }
      const color = ch === ch.toUpperCase() ? 'w' : 'b';
      pieces[FILES[file] + (8 - i)] = color + ch.toUpperCase();
      file++;
    }
  });
  return pieces;
}
