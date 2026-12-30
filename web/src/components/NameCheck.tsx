import { useEffect, useState } from 'react';
import { call } from '../store/auth';

// Vérifie en direct qu'un pseudo est libre (le serveur décide), avec des idées s'il est pris.
export type NameState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'ok' }
  | { status: 'bad'; error: string; suggestions: string[] }
  | { status: 'offline' };

export function useNameCheck(name: string, current?: string): NameState {
  const [state, setState] = useState<NameState>({ status: 'idle' });
  useEffect(() => {
    const n = name.trim();
    if (!n || (current && n.toLowerCase() === current.toLowerCase())) { setState({ status: 'idle' }); return; }
    setState({ status: 'checking' });
    let live = true;
    const t = setTimeout(() => {
      call<{ ok: boolean; error?: string; suggestions?: string[] }>(`/name-check?name=${encodeURIComponent(n)}`)
        .then((r) => live && setState(r.ok ? { status: 'ok' } : { status: 'bad', error: r.error ?? 'Pseudo refusé.', suggestions: r.suggestions ?? [] }))
        .catch(() => live && setState({ status: 'offline' }));
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [name, current]);
  return state;
}

export function NameHint({ state, onPick }: { state: NameState; onPick: (name: string) => void }) {
  if (state.status === 'checking') return <small className="name-hint muted">Vérification…</small>;
  if (state.status === 'ok') return <small className="name-hint ok">✓ Ce pseudo est libre</small>;
  if (state.status === 'bad') return (
    <small className="name-hint bad">
      ✗ {state.error}
      {state.suggestions.length > 0 && (
        <span className="name-ideas">Idées : {state.suggestions.map((s) => (
          <button type="button" key={s} onClick={() => onPick(s)}>{s}</button>
        ))}</span>
      )}
    </small>
  );
  return null;
}
