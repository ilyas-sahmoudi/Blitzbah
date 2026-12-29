import { lazy, Suspense, useState } from 'react';
import { Board2D } from './Board2D';
import type { BoardProps } from './boardUtils';

// La vue 3D (three.js) n'est chargée que si on la choisit.
const Board3D = lazy(() => import('./Board3D'));

const VIEW_KEY = 'shmd.view';
export const webglOk = (() => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
})();

export function useBoardView() {
  const [view, setView] = useState<'2d' | '3d'>(() => {
    try { return webglOk && localStorage.getItem(VIEW_KEY) === '3d' ? '3d' : '2d'; } catch { return '2d'; }
  });
  const toggle = () => {
    const next = view === '2d' ? '3d' : '2d';
    setView(next);
    try { localStorage.setItem(VIEW_KEY, next); } catch { /* rien */ }
  };
  return { view, toggle };
}

export function BoardView({ view, ...props }: BoardProps & { view: '2d' | '3d' }) {
  return view === '3d' ? (
    <Suspense fallback={<div className="muted">Chargement de la 3D…</div>}>
      <Board3D {...props} />
    </Suspense>
  ) : <Board2D {...props} />;
}

export function ViewToggle({ view, toggle }: { view: '2d' | '3d'; toggle: () => void }) {
  return (
    <button className="btn view-toggle" onClick={toggle} disabled={!webglOk}
            title={webglOk ? '' : "La 3D n'est pas disponible sur cet appareil"}>
      {view === '2d' ? '🧊 Vue 3D' : '▦ Vue 2D'}
    </button>
  );
}
