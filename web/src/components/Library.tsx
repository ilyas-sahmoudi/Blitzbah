import { useState } from 'react';
import { takePendingBook } from '../store/nav';
import { t, useLang } from '../i18n';
import { useProfile } from '../store/profile';
import { THEMES } from '../store/theme';
import { AI_LEVELS } from '../../../shared/elo';
import { BOOKS, type BookLang, type ThemeBook } from '../data/books';
import { BigBook } from './BigBook';
import './Library.css';

// Bibliothèque : un livre par thème. Le livre Or est offert, les autres s'ouvrent en battant un niveau de l'IA.
export function Library({ onPlayLevel }: { onPlayLevel?: (level: number) => void }) {
  const p = useProfile();
  const lang = useLang() as BookLang;
  const beaten = p.beaten ?? [];
  const unlocked = (b: ThemeBook) => b.level === null || beaten.includes(b.level);
  const [open, setOpen] = useState<ThemeBook | null>(() => {
    const id = takePendingBook();
    const b = BOOKS.find((x) => x.id === id);
    return b && unlocked(b) ? b : null;
  });

  return (
    <div className="library">
      {open && <BigBook book={open} lang={lang} onClose={() => setOpen(null)} />}
      <div className="library-head">
        <h2>📚 Bibliothèque</h2>
        <p className="muted">Un livre par thème, chacun avec un grand champion des échecs. Bats l&apos;IA sans aide pour ouvrir les suivants.</p>
      </div>
      <div className="shelf">
        {BOOKS.map((b, i) => {
          const theme = THEMES.find((x) => x.id === b.theme)!;
          const ok = unlocked(b);
          return (
            <article key={b.id} className={`book-card ${ok ? '' : 'locked'}`} style={{ ['--c1' as string]: theme.colors[0], ['--c2' as string]: theme.colors[1], animationDelay: `${i * 70}ms` }}
                     onClick={() => ok && setOpen(b)}>
              <div className="book-cover-3d" translate="no">
                <span className="book-icon">{b.icon}</span>
                <span className="book-champ">{b.champion.name}</span>
                <b>{b.title[lang]}</b>
                <small>{t(theme.name)} · {b.champion.era === 'ancien' ? t('Les leçons de') : t('Dans le style de')} {b.champion.name.split(' ').pop()}</small>
                {!ok && <span className="book-lock">🔒</span>}
              </div>
              <div className="book-meta">
                <p translate="no">{b.tagline[lang]}</p>
                {ok ? (
                  <button className="btn btn-gold" onClick={(e) => { e.stopPropagation(); setOpen(b); }}>{b.level === null ? 'Lire (offert)' : 'Lire'}</button>
                ) : (
                  <>
                    <small className="muted">{t('Pour l\u2019ouvrir : bats l\u2019IA {level} sans aide.', { level: t(AI_LEVELS[b.level!]) })}</small>
                    {onPlayLevel && <button className="btn" onClick={(e) => { e.stopPropagation(); onPlayLevel(b.level!); }}>{t('Jouer contre l\u2019IA {level}', { level: t(AI_LEVELS[b.level!]) })}</button>}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
