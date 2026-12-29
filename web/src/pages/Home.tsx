import { useEffect, useState } from 'react';
import './Home.css';

export interface HomeActions {
  play: () => void;
  resume: (() => void) | null;
  openTab: (tab: 'shop' | 'missions' | 'ranking' | 'puzzles') => void;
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
  const slides: Slide[] = [
    ...(resume ? [{ key: 'resume', kicker: 'Partie en cours', title: 'Reprendre la partie', text: 'Votre adversaire vous attend. Retournez sur l\u2019échiquier.', action: 'Reprendre', art: '♟', onClick: resume }] : []),
    { key: 'defi', kicker: 'Défi du jour', title: 'Battez l\u2019IA Difficile avec les Noirs', text: 'Récompense : 150 🪙 et 2 💎. Le défi change chaque jour à minuit.', action: 'Relever le défi', art: '⚔️', onClick: play },
    { key: 'shop', kicker: 'Nouveau en boutique', title: 'Plateau « Améthyste Royale »', text: 'Marbre violet et filets d\u2019or. Prix de lancement : 8 💎 au lieu de 12.', action: 'Voir la boutique', art: '💠', onClick: () => openTab('shop') },
    { key: 'puzzle', kicker: 'Puzzle du jour', title: 'Mat en 2 : trouvez le coup !', text: 'Un nouveau puzzle chaque jour, avec 25 🪙 à la clé.', action: 'Résoudre', art: '🧩', onClick: () => openTab('puzzles') },
  ];
  const [index, setIndex] = useState(0);
  const slide = slides[index % slides.length];

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <main className="home">
      <section className="banner panel shine" key={slide.key} onClick={slide.onClick}>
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

      <section className="home-grid">
        <button className="tile tile-play shine" onClick={play}>
          <span className="tile-icon">♞</span>
          <span className="tile-title">Jouer</span>
          <span className="tile-sub">Contre l'IA · En ligne · À deux</span>
        </button>
        <button className="tile tile-missions" onClick={() => openTab('missions')}>
          <span className="tile-icon">🎯</span>
          <span className="tile-title">Missions</span>
          <span className="tile-sub">2 / 3 aujourd'hui</span>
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
    </main>
  );
}
