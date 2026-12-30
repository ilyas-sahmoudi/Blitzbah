import '../styles/cosmetics.css';
import { CrestLogo } from './CrestLogo';

// Avatar rond avec son cadre de boutique (or, flammes, arc-en-ciel…).
export function Avatar({ emoji, frame = 'none', size = 36 }: { emoji: string; frame?: string; size?: number }) {
  return (
    <span className={`av frame-${frame}`} style={{ width: size, height: size, fontSize: size * 0.58 }}>
      <span className="av-inner">{emoji === 'logo' ? <CrestLogo size={Math.round(size * 0.72)} /> : emoji}</span>
    </span>
  );
}

// Pluie de confettis ou feu d'artifice à la victoire.
export function VictoryEffect({ kind }: { kind: string }) {
  if (kind === 'none') return null;
  const n = kind === 'fireworks' ? 7 : kind === 'hearts' ? 40 : 60;
  return (
    <div className={`victory-fx ${kind}`} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{
          left: `${(i * 37) % 100}%`,
          top: kind === 'fireworks' ? `${15 + ((i * 23) % 45)}%` : undefined,
          animationDelay: `${(i % 12) * (kind === 'confetti' ? 0.12 : 0.35)}s`,
          ['--hue' as string]: `${(i * 47) % 360}`,
        }} />
      ))}
    </div>
  );
}
