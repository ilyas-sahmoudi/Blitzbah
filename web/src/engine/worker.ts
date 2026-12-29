// L'IA réfléchit dans un « worker » : la page reste fluide pendant la recherche.
import { loadEngine, type Engine } from './wasm';

let engine: Promise<Engine> | null = null;

self.onmessage = async (event: MessageEvent<{ id: number; moves: string[]; level: number }>) => {
  engine ??= loadEngine();
  const { id, moves, level } = event.data;
  const result = (await engine).bestMove(moves, level);
  (self as unknown as Worker).postMessage({ id, result });
};
