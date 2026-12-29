import './Soon.css';

const PAGES = {
  shop: { icon: '🛍️', title: 'Boutique', step: 5, items: ['Plateaux', 'Styles de pièces', 'Avatars et cadres', 'Effets de victoire'] },
  missions: { icon: '🎯', title: 'Missions', step: 5, items: ['Missions du jour', 'Défis de la semaine', 'Niveaux XP', 'Trophées'] },
  ranking: { icon: '🏆', title: 'Classement', step: 4, items: ['Classement Elo', 'Partie rapide', 'Liste d\u2019amis', 'Partie avec un code'] },
  puzzles: { icon: '🧩', title: 'Puzzles', step: 6, items: ['Puzzle du jour', 'Mat en 1, 2, 3', 'Puzzle rush', 'Vos erreurs en puzzles'] },
};

export function Soon({ page }: { page: keyof typeof PAGES }) {
  const p = PAGES[page];
  return (
    <main className="soon-page">
      <div className="soon-card panel">
        <div className="soon-icon">{p.icon}</div>
        <h1>{p.title}</h1>
        <p className="muted">Cette page arrive à l'étape {p.step}. Voici ce qu'elle contiendra :</p>
        <div className="soon-items">
          {p.items.map((i) => <span key={i}>{i}</span>)}
        </div>
      </div>
    </main>
  );
}
