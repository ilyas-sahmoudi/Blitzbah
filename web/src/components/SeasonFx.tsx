import { liveEvents } from '../../../shared/events';
import { useNow } from '../store/events';
import './SeasonFx.css';

// Pendant l'événement d'hiver (Nouvel An), de la neige tombe doucement sur les menus.
export function SeasonFx() {
  const now = useNow(60000);
  if (!liveEvents(now).some((e) => e.scene === 'newyear')) return null;
  return (
    <div className="season-snow" aria-hidden>
      {Array.from({ length: 26 }, (_, i) => (
        <i key={i} style={{
          left: `${(i * 41) % 100}%`,
          animationDelay: `${-((i * 1.7) % 12)}s`,
          animationDuration: `${9 + (i % 5) * 2}s`,
          fontSize: `${8 + (i % 4) * 3}px`,
          opacity: 0.35 + (i % 3) * 0.2,
        }}>❄</i>
      ))}
    </div>
  );
}
