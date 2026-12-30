import { askAI } from '../engine/ai';
import type { Engine } from '../engine/wasm';
import { t } from '../i18n';

// Coach : analyse une partie avec le moteur (dans le worker), coup par coup.
// Chaque coup est comparé au meilleur coup du moteur : la différence d'évaluation dit
// s'il s'agit d'une gaffe, d'une erreur ou d'une imprécision.

export const ANALYSIS_LEVEL = 7;   // niveau « analyse » du moteur : rapide, sans hasard ni livre

export type Kind = 'gaffe' | 'erreur' | 'imprecision' | 'mat-rate';
export interface Moment {
  ply: number;             // index du coup dans la partie (0 = premier coup des blancs)
  san: string;             // coup joué
  bestSan: string | null;  // meilleur coup selon le moteur
  best: string | null;     // meilleur coup en UCI (pour la flèche)
  loss: number;            // centipions perdus par rapport au meilleur coup
  kind: Kind;
  mateIn?: number;         // mat raté : en combien de coups
  allowsMate?: number;     // le coup laisse un mat à l'adversaire : en combien de coups
}
export interface Analysis {
  color: 'w' | 'b' | null;   // camp analysé (null : les deux, partie à deux)
  moments: Moment[];
  accuracy: number;          // 0 à 100
  counts: Record<'gaffe' | 'erreur' | 'imprecision', number>;
  evals: number[];           // évaluation (blancs) après chaque coup, pour la courbe
}

const MATE = 2000;
// Évaluation du point de vue des blancs, mats compris (bornée pour les calculs)
const cp = (score: number, mate: number) => (mate ? Math.sign(mate) * (MATE - Math.abs(mate) * 10) : Math.max(-1500, Math.min(1500, score)));
// Probabilité de gain (en %) d'après l'évaluation, comme sur lichess
const winPct = (c: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);

export async function analyseGame(engine: Engine, moves: string[], color: 'w' | 'b' | null,
  onProgress?: (done: number, total: number) => void): Promise<Analysis> {
  const evals: { cp: number; mate: number; best: string | null }[] = [];
  for (let i = 0; i <= moves.length; i++) {
    const line = moves.slice(0, i);
    const st = engine.gameState(line);
    if (st.status === 'checkmate') {
      // le camp au trait est maté
      evals.push({ cp: st.turn === 'w' ? -MATE : MATE, mate: st.turn === 'w' ? -1 : 1, best: null });
    } else if (st.status !== 'ongoing') {
      evals.push({ cp: 0, mate: 0, best: null });
    } else {
      const r = await askAI(line, ANALYSIS_LEVEL);
      evals.push({ cp: cp(r.score, r.mate), mate: r.mate, best: r.move || null });
    }
    onProgress?.(i + 1, moves.length + 1);
  }

  const san = engine.gameState(moves).san;
  const moments: Moment[] = [];
  const counts = { gaffe: 0, erreur: 0, imprecision: 0 };
  let accSum = 0, accN = 0;
  for (let i = 0; i < moves.length; i++) {
    const side: 'w' | 'b' = i % 2 === 0 ? 'w' : 'b';
    if (color && side !== color) continue;
    const sign = side === 'w' ? 1 : -1;
    const before = evals[i], after = evals[i + 1];
    const playedBest = before.best === moves[i];
    const loss = playedBest ? 0 : Math.max(0, (before.cp - after.cp) * sign);
    // précision du coup, d'après la probabilité de gain perdue
    const drop = Math.max(0, winPct(before.cp * sign) - winPct(after.cp * sign));
    accSum += Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
    accN++;

    const bestSan = before.best ? ((s) => s[s.length - 1] ?? null)(engine.gameState([...moves.slice(0, i), before.best]).san) : null;
    const hadMate = before.mate !== 0 && Math.sign(before.mate) === sign;
    const stillMate = after.mate !== 0 && Math.sign(after.mate) === sign;
    let kind: Kind | null = null;
    if (hadMate && !stillMate && !playedBest) kind = 'mat-rate';
    else if (loss >= 300) kind = 'gaffe';
    else if (loss >= 140) kind = 'erreur';
    else if (loss >= 70) kind = 'imprecision';
    if (!kind) continue;
    if (kind !== 'mat-rate') counts[kind]++;
    else counts.gaffe++;
    const givesMate = after.mate !== 0 && Math.sign(after.mate) === -sign && !(before.mate !== 0 && Math.sign(before.mate) === -sign);
    moments.push({ ply: i, san: san[i], bestSan, best: before.best, loss, kind, mateIn: hadMate ? Math.abs(before.mate) : undefined,
      allowsMate: givesMate ? Math.abs(after.mate) : undefined });
  }
  return { color, moments, counts, accuracy: accN ? Math.round(accSum / accN) : 100, evals: evals.slice(1).map((e) => e.cp) };
}

// Nom de la pièce sur une case, d'après la position (FEN), pour les indices du coach
const NAMES: Record<string, string> = { p: 'pion', n: 'cavalier', b: 'fou', r: 'tour', q: 'dame', k: 'roi' };
export function pieceAt(fen: string, square: string) {
  const rows = fen.split(' ')[0].split('/');
  const file = square.charCodeAt(0) - 97, rank = 8 - Number(square[1]);
  let col = 0;
  for (const ch of rows[rank] ?? '') {
    if (/\d/.test(ch)) col += Number(ch);
    else { if (col === file) return t(NAMES[ch.toLowerCase()] ?? 'pièce'); col++; }
  }
  return t('pièce');
}

// Ce que la gaffe coûte, en mots simples
export function lossWords(loss: number) {
  if (loss >= 800) return t('à peu près une dame');
  if (loss >= 450) return t('à peu près une tour');
  if (loss >= 250) return t('à peu près une pièce');
  const pawns = Math.max(1, Math.round(loss / 100));
  return pawns === 1 ? t('environ un pion') : t('environ {n} pions', { n: pawns });
}

export const moveLabel = (ply: number, san: string) => `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? '.' : '…'} ${san}`;

// Résumé de la partie pour le chat IA (données factuelles du moteur seulement)
export function coachContext(a: Analysis, san: string[], result: string, myColor: 'w' | 'b' | null) {
  const lines = [
    `Partie : ${san.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m}` : m)).join(' ')}`,
    `Résultat : ${result}. Le joueur avait les ${myColor === 'b' ? 'Noirs' : 'Blancs'}.`,
    `Précision du joueur selon le moteur : ${a.accuracy} %. Gaffes : ${a.counts.gaffe}, erreurs : ${a.counts.erreur}, imprécisions : ${a.counts.imprecision}.`,
    ...a.moments.slice(0, 12).map((m) => `- ${moveLabel(m.ply, m.san)} : ${m.kind === 'mat-rate' ? `mat en ${m.mateIn} raté` : m.kind} (perte ${(m.loss / 100).toFixed(1)} pion), meilleur coup ${m.bestSan ?? '?'}`),
  ];
  return lines.join('\n').slice(0, 3800);
}
