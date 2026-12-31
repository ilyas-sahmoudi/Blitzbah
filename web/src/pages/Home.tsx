import { useEffect, useRef, useState } from 'react';
import { openPlacement, placementWanted } from '../store/placement';
import '../components/PlacementTest.css';
import { t } from '../i18n';
import { createPortal } from 'react-dom';
import { AuthDialog } from '../components/AuthDialog';
import { useSession } from '../store/auth';
import { DAILY_PUZZLE, spinFree } from '../../../shared/economy';
import { useProfile } from '../store/profile';
import { openDuel, setMoreView } from '../store/nav';
import { BOOKS } from '../data/books';
import { isLive } from '../../../shared/events';
import { countdown, goalClaimed, useEvents } from '../store/events';
import { ITEMS } from '../../../shared/catalog';
import { useClaimable, useMissions } from '../store/missions';
import './Home.css';
import './More.css';

export interface HomeActions {
  play: () => void;
  resume: (() => void) | null;
  openTab: (tab: 'shop' | 'missions' | 'ranking' | 'puzzles' | 'more') => void;
}

interface Slide {
  key: string;
  kicker: string;
  title: string;
  text: string;
  action: string;
  art: string;
  onClick: () => void;
}

export function Home({ play, resume, openTab }: HomeActions) {
  // Tout ce que montre l'accueil vient des vraies données du jeu : missions du jour, boutique, puzzle du jour.
  const { daily } = useMissions();
  const claimable = useClaimable();
  const session = useSession();
  const [auth, setAuth] = useState<'login' | 'register' | null>(null);
  const profile = useProfile();
  const free = !!session && spinFree(profile);
  const books = BOOKS.filter((b) => b.level === null || (profile.beaten ?? []).includes(b.level)).length;
  const openMore = (v: 'spin' | 'library' | 'events') => { setMoreView(v); openTab('more'); };
  const { now, events } = useEvents();
  const ev = events.find((e) => isLive(e, now));
  const done = daily.filter((m) => m.done).length;
  const next = daily.find((m) => !m.done) ?? daily.find((m) => !m.claimed);
  const reward = (m: { coins: number; gems?: number }) => `${m.coins} 🪙` + (m.gems ? ` et ${m.gems} 💎` : '');
  const promo = ITEMS.find((i) => i.oldPrice && i.oldPrice > i.price && i.cat !== 'board');   // les plateaux sont offerts
  const money = (n: number, c: string) => `${n} ${c === 'gems' ? '💎' : '🪙'}`;
  const slides: Slide[] = [
    ...(ev ? [{ key: 'event', kicker: `${t('Événement')} · ${countdown(ev, now)}`, title: t(ev.name),
      text: `${t(ev.desc)} ${t('{n} / {total} objectifs', { n: ev.goals.filter((g) => goalClaimed(profile, ev, g.id)).length, total: ev.goals.length })}.`,
      action: 'Voir l\u2019événement', art: ev.icon, onClick: () => openMore('events') }] : []),
    ...(resume ? [{ key: 'resume', kicker: 'Partie en cours', title: 'Reprendre la partie', text: 'Votre adversaire vous attend. Retournez sur l\u2019échiquier.', action: 'Reprendre', art: '♟', onClick: resume }] : []),
    next
      ? { key: 'mission', kicker: `Mission du jour · ${done} / ${daily.length}`, title: next.text, text: next.done ? 'Mission réussie : ta récompense t\u2019attend.' : `Récompense : ${reward(next)}. Les missions changent chaque jour à minuit.`, action: next.done ? 'Réclamer' : 'Voir les missions', art: '🎯', onClick: () => openTab('missions') }
      : { key: 'mission', kicker: 'Missions du jour', title: 'Toutes les missions sont faites !', text: 'Reviens demain pour de nouvelles missions.', action: 'Jouer une partie', art: '🏆', onClick: play },
    ...(promo ? [{ key: 'shop', kicker: 'Promo en boutique', title: t(promo.cat === 'board' ? 'Plateau « {name} »' : 'Objet « {name} »', { name: t(promo.name) }),
      text: t('{desc} Prix : {price} au lieu de {old}.', { desc: t(promo.desc), price: money(promo.price, promo.currency), old: money(promo.oldPrice!, promo.currency) }), action: 'Voir la boutique', art: '💠', onClick: () => openTab('shop') }] : []),
    { key: 'puzzle', kicker: 'Puzzle du jour', title: 'Trouve le mat du jour !', text: `Un nouveau puzzle chaque jour, avec ${reward(DAILY_PUZZLE)} à la clé.`, action: 'Résoudre', art: '🧩', onClick: () => openTab('puzzles') },
  ];
  const [index, setIndex] = useState(0);
  const slide = slides[index % slides.length];
  const swipe = useRef<number | null>(null);   // glisser la bannière au doigt

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <main className="home">
      <section className="banner panel shine" key={slide.key} onClick={slide.onClick}
               onPointerDown={(e) => { swipe.current = e.clientX; }}
               onPointerUp={(e) => {
                 const dx = e.clientX - (swipe.current ?? e.clientX); swipe.current = null;
                 if (Math.abs(dx) > 50) { e.stopPropagation(); setIndex((i) => (i + (dx < 0 ? 1 : slides.length - 1)) % slides.length); }
               }}>
        <div className="banner-text">
          <span className="kicker">{slide.kicker}</span>
          <h1>{slide.title}</h1>
          <p>{slide.text}</p>
          <button className="btn btn-gold" onClick={(e) => { e.stopPropagation(); slide.onClick(); }}>
            {slide.action} →
          </button>
        </div>
        <div className="banner-art">{slide.art}</div>
        <div className="dots">
          {slides.map((s, i) => (
            <button key={s.key} className={i === index % slides.length ? 'on' : ''}
                    onClick={(e) => { e.stopPropagation(); setIndex(i); }} aria-label={s.title} />
          ))}
        </div>
      </section>

      {!session && (
        <section className="guest-card panel">
          <span className="guest-icon">👤</span>
          <div className="guest-text">
            <b>Tu joues en invité</b>
            <span>Crée ton compte gratuit : <b className="gold-text">12 000 🪙 et 2 200 💎 offerts</b>, tu entres dans le classement et tu joues avec tes amis.</span>
          </div>
          <div className="guest-actions">
            <button className="btn btn-gold" onClick={() => setAuth('register')}>Créer un compte</button>
            <button className="btn" onClick={() => setAuth('login')}>Se connecter</button>
          </div>
        </section>
      )}
      {auth && createPortal(<AuthDialog initialMode={auth} onClose={() => setAuth(null)} />, document.body)}

      {placementWanted(session?.user) && (
        <button className="placement-card" onClick={openPlacement}>
          <span className="pc-coach" aria-hidden>🎓</span>
          <span className="pc-text">
            <b>{t('Test de niveau avec le coach')}</b>
            <small>{t('10 positions pour trouver ton vrai Elo de départ, au lieu de commencer au hasard.')}</small>
          </span>
          <span className="btn btn-gold">{t('Faire le test')}</span>
        </button>
      )}

      <section className="home-grid">
        <button className="tile tile-play shine" onClick={play}>
          <span className="tile-icon">♞</span>
          <span className="tile-title">Jouer</span>
          <span className="tile-sub">Contre l'IA · En ligne · À deux</span>
        </button>
        <button className="tile tile-missions" onClick={() => openTab('missions')}>
          {claimable > 0 && <span className="dot tile-dot">{claimable}</span>}
          <span className="tile-icon">🎯</span>
          <span className="tile-title">Missions</span>
          <span className="tile-sub">{done} / {daily.length} aujourd'hui</span>
        </button>
        <button className="tile tile-shop" onClick={() => openTab('shop')}>
          <span className="tile-icon">🛍️</span>
          <span className="tile-title">Boutique</span>
          <span className="tile-sub">Plateaux, pièces, avatars</span>
        </button>
        <button className="tile tile-ranking" onClick={() => openTab('ranking')}>
          <span className="tile-icon">🏆</span>
          <span className="tile-title">Classement</span>
          <span className="tile-sub">Les meilleurs joueurs</span>
        </button>
      </section>

      <section className="home-extras">
        <button className="more-tile shine" onClick={() => openMore('spin')}>
          {free && <span className="dot tile-dot">1</span>}
          <span className="mt-icon">🎡</span>
          <span className="mt-text"><b>Roue de la chance</b><small>{free ? 'Ton tour gratuit du jour t\u2019attend !' : 'Gagne des pièces, des effets et des cadres'}</small></span>
        </button>
        <button className="more-tile duel-tile" onClick={() => openDuel()}>
          <span className="mt-icon">⚔️</span>
          <span className="mt-text"><b>1 contre 1 avec un ami</b><small>Défie un ami ou envoie-lui un lien</small></span>
        </button>
        <button className="more-tile" onClick={() => openMore('library')}>
          <span className="mt-icon">📚</span>
          <span className="mt-text"><b>Bibliothèque</b><small>{t('{n} / {total} livres ouverts', { n: books, total: BOOKS.length })}</small></span>
        </button>
      </section>
    </main>
  );
}
