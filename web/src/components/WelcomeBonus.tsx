import { useEffect, useState } from 'react';
import { onWelcome } from '../store/auth';
import { ui } from '../game/sound';
import './DailyGift.css';

type Bonus = { coins: number; gems: number };
// Le bonus que le serveur vient de donner (la page attend qu'il soit fermé avant le cadeau du jour)
export function useWelcomeBonus() {
  const [bonus, setBonus] = useState<Bonus | null>(null);
  useEffect(() => onWelcome((b) => { setBonus(b); ui('tab'); }), []);
  return [bonus, () => setBonus(null)] as const;
}

// Bonus de bienvenue : s'affiche une fois, quand le serveur vient de le donner au compte.
export function WelcomeBonus({ bonus, onClose: setBonus }: { bonus: Bonus | null; onClose: (b: null) => void }) {
  if (!bonus) return null;
  return (
    <div className="overlay" onClick={() => setBonus(null)}>
      <div className="dialog panel gift-dialog welcome-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="welcome-burst">🎉</div>
        <h2>Bienvenue sur SHMD Chess !</h2>
        <p className="muted">Pour fêter ton compte, voici ton bonus de bienvenue :</p>
        <div className="welcome-gifts">
          <span><b>+{bonus.coins.toLocaleString('fr-FR')}</b> 🪙</span>
          <span><b>+{bonus.gems.toLocaleString('fr-FR')}</b> 💎</span>
        </div>
        <p className="muted">C&apos;est déjà sur ton compte. Fais un tour à la boutique !</p>
        <button className="btn btn-gold" onClick={() => setBonus(null)}>Super, merci !</button>
      </div>
    </div>
  );
}
