import { t } from '../i18n';
import { LEVELS } from '../game/useGame';
import { BOOKS } from '../data/books';
import './LevelPath.css';

// Le chemin des 7 niveaux de l'IA : battus (✓), celui qu'on vient de jouer, le suivant qui s'allume,
// et un petit livre sur les niveaux qui en ouvrent un.
export function LevelPath({ level, beaten, won }: { level: number; beaten: number[]; won: boolean }) {
  return (
    <div className="level-path" aria-label={t('Défi des 7 IA')}>
      {LEVELS.map((name, i) => {
        const done = beaten.includes(i);
        const state = i === level ? 'current' : won && i === level + 1 ? 'next' : '';
        const book = BOOKS.find((b) => b.level === i);
        return (
          <div key={name} className={`lp-step ${done ? 'done' : ''} ${state}`} style={{ animationDelay: `${i * 70}ms` }} title={t(name)}>
            {i > 0 && <span className={`lp-line ${beaten.includes(i - 1) ? 'lit' : ''}`} />}
            <span className="lp-dot">{done ? '✓' : i + 1}{book && <i className="lp-book">📖</i>}</span>
            {(i === level || state === 'next') && <small className="lp-name">{t(name)}</small>}
          </div>
        );
      })}
    </div>
  );
}
