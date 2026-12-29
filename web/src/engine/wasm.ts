// Chargement du moteur C++ compilé en WebAssembly (engine/ → public/engine.wasm).
// Le moteur n'a besoin que de quelques fonctions système (WASI) : horloge, hasard.

export interface GameState {
  fen: string;
  turn: 'w' | 'b';
  status: 'ongoing' | 'checkmate' | 'stalemate' | 'fifty' | 'repetition' | 'material';
  check: boolean;
  legal: string[];
  san: string[];
  error?: string;
}

export interface BestMove {
  move: string;
  score: number;   // centipions, + = avantage blanc
  mate: number;    // > 0 : les blancs matent en n, < 0 : les noirs
  depth: number;
  book: boolean;
}

export interface Engine {
  gameState(moves: string[]): GameState;
  bestMove(moves: string[], level: number): BestMove;
}

export async function loadEngine(url = '/engine.wasm'): Promise<Engine> {
  let memory: WebAssembly.Memory;
  const view = () => new DataView(memory.buffer);
  const wasi = {
    environ_get: () => 0,
    environ_sizes_get: (count: number, size: number) => {
      view().setUint32(count, 0, true);
      view().setUint32(size, 0, true);
      return 0;
    },
    clock_time_get: (_id: number, _precision: bigint, out: number) => {
      view().setBigUint64(out, BigInt(Math.round(performance.now() * 1e6)), true);
      return 0;
    },
    fd_close: () => 0,
    fd_seek: () => 0,
    fd_write: () => 0,
    proc_exit: (code: number) => {
      throw new Error(`engine exit ${code}`);
    },
    random_get: (ptr: number, len: number) => {
      crypto.getRandomValues(new Uint8Array(memory.buffer, ptr, len));
      return 0;
    },
  };
  const bytes = await (await fetch(url)).arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: wasi });
  const ex = instance.exports as Record<string, any>;
  memory = ex.memory;
  ex._initialize();

  const call = (fn: string, text: string, ...args: number[]) => {
    const data = new TextEncoder().encode(text + '\0');
    const ptr = ex.alloc(data.length);
    new Uint8Array(memory.buffer, ptr, data.length).set(data);
    const result = ex[fn](ptr, ...args);
    ex.dealloc(ptr);
    const out = new Uint8Array(memory.buffer, result);
    let end = 0;
    while (out[end]) end++;
    return JSON.parse(new TextDecoder().decode(out.subarray(0, end)));
  };

  return {
    gameState: (moves) => call('game_state', moves.join(' ')),
    bestMove: (moves, level) => call('best_move', moves.join(' '), level),
  };
}
