import type { Moment } from '../store/music';

// Le moment d'une partie, pour la playlist « Match » (sans dépendance : testé seul)
export interface Input {
  fen?: string;
  plies: number;               // demi-coups joués
  check: boolean;
  myClock?: number;            // ms restantes à la pendule du joueur (undefined : sans pendule)
  myColor?: 'w' | 'b';         // contre l'IA ou en ligne ; absent à deux sur le même écran
  score?: number;              // centipions, + = avantage blanc (contre l'IA)
  finished: boolean;
}

// Pièces (hors rois et pions) encore sur l'échiquier
function pieces(fen = '') {
  const board = fen.split(' ')[0] ?? '';
  return (board.match(/[qrbnQRBN]/g) ?? []).length;
}

// Du plus urgent au plus calme
export function momentOf(i: Input): Moment {
  if (i.myClock !== undefined && i.myClock > 0 && i.myClock < 30000) return 'zeitnot';
  if (i.check) return 'tension';
  if (i.score !== undefined && i.myColor) {
    const mine = i.myColor === 'w' ? i.score : -i.score;
    if (mine <= -300) return 'tension';
    if (mine >= 250) return 'avantage';
  }
  if (i.plies >= 20 && pieces(i.fen) <= 4) return 'finale';
  if (i.plies < 16) return 'ouverture';
  return 'milieu';
}
