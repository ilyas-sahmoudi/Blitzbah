import { useEffect, useState } from 'react';
import './Toast.css';

// Petites notifications en bas de l'écran.
type Msg = { id: number; text: string; kind: 'ok' | 'info' | 'error' };
let push: ((m: Msg) => void) | null = null;

export function toast(text: string, kind: Msg['kind'] = 'info') {
  push?.({ id: Date.now() + Math.random(), text, kind });
}

export function Toasts() {
  const [list, setList] = useState<Msg[]>([]);
  useEffect(() => {
    push = (m) => {
      setList((l) => [...l.slice(-2), m]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== m.id)), 3200);
    };
    return () => { push = null; };
  }, []);
  return (
    <div className="toasts">
      {list.map((m) => <div key={m.id} className={`toast ${m.kind}`}>{m.text}</div>)}
    </div>
  );
}
