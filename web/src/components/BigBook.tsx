import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n';
import { THEMES } from '../store/theme';
import { CREDIT, type BookLang, type ThemeBook } from '../data/books';
import { FenBoard } from './FenBoard';
import { ui } from '../game/sound';
import './BigBook.css';

// Le livre en grand format : couverture du champion, puis le livre ouvert en double page (une page sur téléphone),
// avec de vraies pages qui se tournent. Flèches, clavier, glisser du doigt, ou sommaire pour aller à un chapitre.
type Page =
  | { kind: 'champion' } | { kind: 'contents' }
  | { kind: 'text'; ch: number } | { kind: 'art'; ch: number }
  | { kind: 'tip' } | { kind: 'back' };

const useWide = () => {
  const q = '(min-width: 900px)';
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const on = () => setWide(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  return wide;
};

function Monogram({ text, size = 120 }: { text: string; size?: number }) {
  return (
    <div className="bb-mono" style={{ width: size, height: size, fontSize: size * (text.length > 2 ? 0.28 : 0.36) }} aria-hidden>
      <span>{text}</span>
    </div>
  );
}

export function BigBook({ book, lang, onClose }: { book: ThemeBook; lang: BookLang; onClose: () => void }) {
  const wide = useWide();
  const theme = THEMES.find((x) => x.id === book.theme)!;
  const c = book.champion;
  const rtl = lang === 'ar';
  // Pages, puis doubles pages sur grand écran
  const pages: Page[] = [{ kind: 'champion' }, { kind: 'contents' }];
  // sur téléphone, l'échiquier va sous le texte du chapitre, sur la même page
  book.chapters.forEach((_, i) => { pages.push({ kind: 'text', ch: i }); if (wide) pages.push({ kind: 'art', ch: i }); });
  pages.push({ kind: 'tip' }, { kind: 'back' });
  const spreads: [Page, Page][] = [];
  for (let i = 0; i < pages.length; i += 2) spreads.push([pages[i], pages[i + 1] ?? { kind: 'back' }]);
  const count = wide ? spreads.length : pages.length;

  const [opened, setOpened] = useState(false);       // la couverture est ouverte
  const [opening, setOpening] = useState(false);
  const [idx, setIdx] = useState(0);
  const [turn, setTurn] = useState<'next' | 'prev' | null>(null);
  const timer = useRef(0);

  const go = useCallback((dir: 'next' | 'prev') => {
    if (turn) return;
    if (!opened) { if (dir === 'next') open(); return; }
    if (dir === 'next' && idx >= count - 1) return;
    if (dir === 'prev' && idx === 0) { setOpened(false); return; }
    ui('tick');
    setTurn(dir);
    timer.current = window.setTimeout(() => { setIdx((i) => i + (dir === 'next' ? 1 : -1)); setTurn(null); }, 650);
  }, [turn, opened, idx, count]);   // eslint-disable-line react-hooks/exhaustive-deps
  const open = () => {
    if (opening) return;
    ui('tab'); setOpening(true);
    timer.current = window.setTimeout(() => { setOpened(true); setOpening(false); setIdx(0); }, 750);
  };
  const jump = (ch: number) => {
    const target = pages.findIndex((p) => p.kind === 'text' && p.ch === ch);
    setIdx(wide ? Math.floor(target / 2) : target);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (idx >= count) setIdx(count - 1); }, [count, idx]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(rtl ? 'prev' : 'next');
      if (e.key === 'ArrowLeft') go(rtl ? 'next' : 'prev');
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [go, onClose, rtl]);
  const swipe = useRef<number | null>(null);

  const quote = c.lineKind === 'quote';
  const render = (p: Page) => {
    switch (p.kind) {
      case 'champion': return (
        <div className="bb-page bb-champion">
          <small className="bb-kicker">{c.era === 'ancien' ? t('Le champion') : t('Inspiré de')}</small>
          <Monogram text={c.initials} />
          <h2 translate="no">{c.name}</h2>
          <p className="bb-dates" translate="no">{c.dates[lang]}</p>
          <p className="bb-role" translate="no">{c.role[lang]}</p>
          <blockquote className={quote ? 'quote' : 'fact'} translate="no" dir={rtl ? 'rtl' : 'ltr'}>
            {quote ? `« ${c.line[lang]} »` : c.line[lang]}
            {c.source && <cite>{c.name.split(' ').pop()}, {c.source}</cite>}
          </blockquote>
        </div>
      );
      case 'contents': return (
        <div className="bb-page bb-contents" dir={rtl ? 'rtl' : 'ltr'}>
          <small className="bb-kicker">{t('Sommaire')}</small>
          <ol translate="no">
            {book.chapters.map((ch, i) => (
              <li key={i}><button onClick={() => jump(i)}><b>{i + 1}</b><span>{ch.title[lang]}</span><i>{ch.diagram ? '♟' : ''}</i></button></li>
            ))}
          </ol>
        </div>
      );
      case 'text': {
        const ch = book.chapters[p.ch];
        return (
          <div className="bb-page bb-text" dir={rtl ? 'rtl' : 'ltr'} translate="no">
            <small className="bb-kicker">{t('Chapitre {n}', { n: p.ch + 1 })}</small>
            <h3>{ch.title[lang]}</h3>
            {ch.body[lang].map((para, i) => <p key={i} className={i === 0 ? 'lead' : ''}>{para}</p>)}
            {!wide && ch.diagram && (
              <figure className="bb-inline-art">
                <FenBoard fen={ch.diagram.fen} arrows={ch.diagram.arrows} />
                <figcaption className="bb-caption">{ch.diagram.caption[lang]}</figcaption>
              </figure>
            )}
            {!wide && !ch.diagram && (
              <div className="bb-ornament bb-orn-end" aria-hidden>
                <span className="bb-orn-line" />
                <span className="bb-orn-icon">{book.icon}</span>
              </div>
            )}
            <span className="bb-folio">{wide ? p.ch * 2 + 3 : p.ch + 3}</span>
          </div>
        );
      }
      case 'art': {
        const ch = book.chapters[p.ch];
        return (
          <div className="bb-page bb-art" translate="no">
            {ch.diagram ? (
              <>
                <FenBoard fen={ch.diagram.fen} arrows={ch.diagram.arrows} />
                <p className="bb-caption" dir={rtl ? 'rtl' : 'ltr'}>{ch.diagram.caption[lang]}</p>
              </>
            ) : (
              <div className="bb-ornament" aria-hidden>
                <span className="bb-orn-icon">{book.icon}</span>
                <span className="bb-orn-line" />
                <b>{ch.title[lang]}</b>
              </div>
            )}
            <span className="bb-folio">{p.ch * 2 + 4}</span>
          </div>
        );
      }
      case 'tip': return (
        <div className="bb-page bb-tip" dir={rtl ? 'rtl' : 'ltr'}>
          <small className="bb-kicker">{t('Le conseil du livre')}</small>
          <div className="bb-tip-box" translate="no">💡 {book.tip[lang]}</div>
        </div>
      );
      case 'back': return (
        <div className="bb-page bb-back">
          <b className="bb-fin">{t('Fin')}</b>
          <p className="muted" translate="no" dir={rtl ? 'rtl' : 'ltr'}>{CREDIT[c.era][lang]}</p>
          <button className="btn btn-gold" onClick={onClose}>{t('Fermer le livre')}</button>
        </div>
      );
    }
  };

  // ce qui est affiché pendant qu'une page tourne
  const cur = wide ? spreads[Math.min(idx, count - 1)] : null;
  const leaf = (front: Page, back: Page, side: 'right' | 'left') => (
    <div className={`bb-leaf ${side} ${turn}`}>
      <div className="bb-face front">{render(front)}</div>
      <div className="bb-face back">{render(back)}</div>
    </div>
  );

  return createPortal(
    <div className="bb-overlay" onClick={onClose} style={{ ['--c1' as string]: theme.colors[0], ['--c2' as string]: theme.colors[1] }}>
      <button className="bb-close" aria-label={t('Fermer le livre')} onClick={onClose}>✕</button>
      <div className="bb-stage" onClick={(e) => e.stopPropagation()}
           onPointerDown={(e) => { swipe.current = e.clientX; }}
           onPointerUp={(e) => { const dx = e.clientX - (swipe.current ?? e.clientX); swipe.current = null; if (Math.abs(dx) > 60) go((dx < 0) !== rtl ? 'next' : 'prev'); }}>
        {!opened ? (
          // ---------- la couverture ----------
          <div className={`bb-cover ${opening ? 'opening' : ''}`} onClick={open}>
            <div className="bb-cover-face" translate="no">
              <span className="bb-cover-frame" aria-hidden />
              <span className="bb-cover-icon" aria-hidden>{book.icon}</span>
              <small className="bb-cover-kicker">{c.era === 'ancien' ? t('Les leçons de') : t('Dans le style de')}</small>
              <h2 className="bb-cover-name">{c.name}</h2>
              <p className="bb-cover-dates">{c.dates[lang]} · {c.role[lang]}</p>
              <Monogram text={c.initials} size={wide ? 132 : 104} />
              <h1 className="bb-cover-title" dir={rtl ? 'rtl' : 'ltr'}>{book.title[lang]}</h1>
              <p className="bb-cover-line" dir={rtl ? 'rtl' : 'ltr'}>{quote ? `« ${c.line[lang]} »` : c.line[lang]}</p>
              <small className="bb-cover-credit">{c.era === 'ancien' ? t('Adapté par Blitzbah') : t('Écrit par Blitzbah, inspiré de son style')}</small>
            </div>
            <span className="bb-cover-hint">{t('Touche pour ouvrir')}</span>
          </div>
        ) : wide && cur ? (
          // ---------- double page ----------
          <div className={`bb-spread ${rtl ? 'mirror' : ''}`} dir="ltr">
            <div className="bb-half left">{render(turn === 'prev' ? spreads[idx - 1][0] : cur[0])}</div>
            <div className="bb-half right">{render(turn === 'next' ? spreads[idx + 1][1] : cur[1])}</div>
            <span className="bb-spine" aria-hidden />
            {turn === 'next' && leaf(cur[1], spreads[idx + 1][0], 'right')}
            {turn === 'prev' && leaf(cur[0], spreads[idx - 1][1], 'left')}
          </div>
        ) : (
          // ---------- une page (téléphone) ----------
          <div className={`bb-single ${rtl ? 'mirror' : ''}`} dir="ltr">
            <div className="bb-half solo">{render(turn === 'next' ? pages[idx + 1] : pages[idx])}</div>
            {turn === 'next' && <div className="bb-leaf solo next"><div className="bb-face front">{render(pages[idx])}</div></div>}
            {turn === 'prev' && <div className="bb-leaf solo prev"><div className="bb-face front">{render(pages[idx - 1])}</div></div>}
          </div>
        )}
        {opened && (
          <div className="bb-nav">
            <button className="btn" onClick={() => go('prev')} aria-label={t('Page précédente')}>{rtl ? '▶' : '◀'}</button>
            <span>{idx + 1} / {count}</span>
            <button className="btn btn-gold" onClick={() => go('next')} disabled={idx >= count - 1} aria-label={t('Page suivante')}>{rtl ? '◀' : '▶'}</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
