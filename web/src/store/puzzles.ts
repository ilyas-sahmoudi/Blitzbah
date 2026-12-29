import { act } from './wallet';

// Puzzles « mat en N » générés par le moteur (tools/puzzles.mjs) + ceux tirés des parties du joueur
export interface Puzzle { id: string; mate: number; moves: string[]; solution: string[]; own?: boolean }
export type OwnPuzzle = Puzzle;

let cache: Promise<Puzzle[]> | null = null;
export const loadPuzzles = (): Promise<Puzzle[]> => (cache ??= fetch('/puzzles.json').then((r) => r.json()));

export async function puzzleOfDay(d = new Date()) {
  const all = await loadPuzzles();
  const pool = all.filter((p) => p.mate >= 2);
  const day = Math.floor(d.getTime() / 86400000);
  return pool[(day * 13) % pool.length];
}

// Le dernier coup d'une partie gagnée par mat devient un puzzle (mat en 1)
export function saveOwnPuzzle(moves: string[]) {
  if (moves.length >= 12) act({ type: 'own-puzzle', moves }, { moves });
}
