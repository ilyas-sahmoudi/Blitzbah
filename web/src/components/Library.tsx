import { useState } from 'react';
import { takePendingBook } from '../store/nav';
import { t, useLang } from '../i18n';
import { useProfile } from '../store/profile';
import { THEMES } from '../store/theme';
import { AI_LEVELS } from '../../../shared/elo';
import { BOOKS, type BookLang, type ThemeBook } from '../data/books';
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

  if (open) return <BookView book={open} lang={lang} onBack={() => setOpen(null)} />;
  return (
    <div className="library">
      <div className="library-head">
        <h2>📚 Bibliothèque</h2>
        <p className="muted">Un livre par thème pour devenir plus fort. Bats l&apos;IA sans aide pour ouvrir les suivants.</p>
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
                <b>{b.title[lang]}</b>
                <small>{t(theme.name)}</small>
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

function BookView({ book, lang, onBack }: { book: ThemeBook; lang: BookLang; onBack: () => void }) {
  const theme = THEMES.find((x) => x.id === book.theme)!;
  const [page, setPage] = useState(0);
  const ch = book.chapters[page];
  return (
    <div className="book-view" style={{ ['--c1' as string]: theme.colors[0], ['--c2' as string]: theme.colors[1] }}>
      <button className="btn book-back" onClick={onBack}>← Bibliothèque</button>
      <header className="book-title" translate="no">
        <span className="book-icon">{book.icon}</span>
        <h2>{book.title[lang]}</h2>
        <p className="muted">{book.tagline[lang]}</p>
      </header>
      <nav className="book-chapters" translate="no">
        {book.chapters.map((c, i) => (
          <button key={i} className={i === page ? 'on' : ''} onClick={() => setPage(i)}>{i + 1}. {c.title[lang]}</button>
        ))}
      </nav>
      <article className="book-page panel" key={page} translate="no" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <h3>{ch.title[lang]}</h3>
        {ch.body[lang].map((para, i) => <p key={i}>{para}</p>)}
        {page === book.chapters.length - 1 && <p className="book-tip">💡 {book.tip[lang]}</p>}
      </article>
      <div className="book-nav">
        <button className="btn" disabled={page === 0} onClick={() => setPage(page - 1)}>← Précédent</button>
        <span className="muted">{page + 1} / {book.chapters.length}</span>
        <button className="btn btn-gold" disabled={page === book.chapters.length - 1} onClick={() => setPage(page + 1)}>Suivant →</button>
      </div>
    </div>
  );
}
