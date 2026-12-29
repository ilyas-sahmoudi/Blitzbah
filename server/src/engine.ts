// Le moteur C++ de ChessGame (WebAssembly) côté serveur : il vérifie chaque coup joué en ligne.
import wasmModule from './engine.wasm';

export interface GameState {
  fen: string;
  turn: 'w' | 'b';
  status: 'ongoing' | 'checkmate' | 'stalemate' | 'fifty' | 'repetition' | 'material';
  check: boolean;
  legal: string[];
  san: string[];
  error?: string;
}

let ready: Promise<(moves: string[]) => GameState> | null = null;

export function engine() {
  ready ??= (async () => {
    let memory: WebAssembly.Memory;
    const view = () => new DataView(memory.buffer);
    const wasi = {
      environ_get: () => 0,
      environ_sizes_get: (count: number, size: number) => { view().setUint32(count, 0, true); view().setUint32(size, 0, true); return 0; },
      clock_time_get: (_id: number, _p: bigint, out: number) => { view().setBigUint64(out, BigInt(Date.now()) * 1_000_000n, true); return 0; },
      fd_close: () => 0, fd_seek: () => 0, fd_write: () => 0,
      proc_exit: (code: number) => { throw new Error(`engine exit ${code}`); },
      random_get: (ptr: number, len: number) => { crypto.getRandomValues(new Uint8Array(memory.buffer, ptr, len)); return 0; },
    };
    const instance = await WebAssembly.instantiate(wasmModule as WebAssembly.Module, { wasi_snapshot_preview1: wasi });
    const ex = instance.exports as Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
    memory = ex.memory;
    ex._initialize();
    return (moves: string[]) => {
      const data = new TextEncoder().encode(moves.join(' ') + '\0');
      const ptr = ex.alloc(data.length);
      new Uint8Array(memory.buffer, ptr, data.length).set(data);
      const res = ex.game_state(ptr);
      ex.dealloc(ptr);
      const out = new Uint8Array(memory.buffer, res);
      let end = 0;
      while (out[end]) end++;
      return JSON.parse(new TextDecoder().decode(out.subarray(0, end))) as GameState;
    };
  })();
  return ready;
}
