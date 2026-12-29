import type { BestMove } from './wasm';

// Demandes au worker de l'IA, une promesse par demande.
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
let nextId = 1;
const pending = new Map<number, (r: BestMove) => void>();
worker.onmessage = (e: MessageEvent<{ id: number; result: BestMove }>) => {
  pending.get(e.data.id)?.(e.data.result);
  pending.delete(e.data.id);
};

export function askAI(moves: string[], level: number): Promise<BestMove> {
  const id = nextId++;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    worker.postMessage({ id, moves, level });
  });
}
