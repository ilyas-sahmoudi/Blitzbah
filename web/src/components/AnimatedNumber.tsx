import { useEffect, useRef, useState } from 'react';

// Un compteur qui défile jusqu'à sa nouvelle valeur (jetons, gemmes), vert s'il monte, rouge s'il baisse.
export function AnimatedNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const [dir, setDir] = useState<'up' | 'down' | ''>('');
  const from = useRef(value);
  const raf = useRef(0);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setDir(value > start ? 'up' : 'down');
    const t0 = performance.now(), duration = reduce ? 0 : Math.min(900, 350 + Math.abs(value - start) / 20);
    const step = (now: number) => {
      const k = duration ? Math.min(1, (now - t0) / duration) : 1;
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(start + (value - start) * eased);
      setShown(v);
      from.current = v;
      if (k < 1) raf.current = requestAnimationFrame(step);
      else setTimeout(() => setDir(''), 450);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [value]);
  return <b className={`count ${dir}`}>{shown.toLocaleString('fr-FR')}</b>;
}
