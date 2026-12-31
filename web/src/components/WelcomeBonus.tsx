import { useEffect, useState } from 'react';
import { getSession, onGiftForAll, onWelcome } from '../store/auth';
import { getProfile, updateProfile } from '../store/profile';
import { ui } from '../game/sound';
import { GIFT_FOR_ALL } from '../../../shared/economy';
import './DailyGift.css';

type Bonus = { coins: number; gems: number; kind?: 'welcome' | 'gift' };
const GUEST_GIFT = 'shmd.allGift';

// Les cadeaux que le serveur vient de donner, l'un après l'autre
// (la page attend qu'ils soient fermés avant le cadeau du jour)
export function useWelcomeBonus() {
  const [queue, setQueue] = useState<Bonus[]>([]);
  useEffect(() => {
    const offW = onWelcome((b) => { setQueue((q) => [...q, { ...b, kind: 'welcome' }]); ui('tab'); });
    const offG = onGiftForAll((b) => { setQueue((q) => [...q, { ...b, kind: 'gift' }]); ui('tab'); });
    // invité : le même cadeau, une fois dans ce navigateur
    const t = setTimeout(() => {
      try {
        if (getSession() || localStorage.getItem(GUEST_GIFT)) return;
        localStorage.setItem(GUEST_GIFT, new Date().toISOString().slice(0, 10));
        const p = getProfile();
        updateProfile({ coins: p.coins + GIFT_FOR_ALL.coins, gems: p.gems + GIFT_FOR_ALL.gems });
        setQueue((q) => [...q, { ...GIFT_FOR_ALL, kind: 'gift' }]);
      } catch { /* navigation privée */ }
    }, 1500);
    return () => { offW(); offG(); clearTimeout(t); };
  }, []);
  return [queue[0] ?? null, () => setQueue((q) => q.slice(1))] as const;
}

// Bonus de bienvenue : s'affiche une fois, quand le serveur vient de le donner au compte.
export function WelcomeBonus({ bonus, onClose: setBonus }: { bonus: Bonus | null; onClose: (b?: null) => void }) {
  if (!bonus) return null;
  return (
    <div className="overlay" onClick={() => setBonus(null)}>
      <div className="dialog panel gift-dialog welcome-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="welcome-burst">{bonus.kind === 'gift' ? '🎁' : '🎉'}</div>
        {bonus.kind === 'gift' ? (
          <>
            <h2>Un cadeau pour tout le monde !</h2>
            <p className="muted">Blitzbah offre à chaque joueur :</p>
          </>
        ) : (
          <>
            <h2>Bienvenue sur Blitzbah !</h2>
            <p className="muted">Pour fêter ton compte, voici ton bonus de bienvenue :</p>
          </>
        )}
        <div className="welcome-gifts">
          <span><b>+{bonus.coins.toLocaleString('fr-FR')}</b> 🪙</span>
          <span><b>+{bonus.gems.toLocaleString('fr-FR')}</b> 💎</span>
        </div>
        <p className="muted">{bonus.kind === 'gift' ? 'C\u2019est déjà ajouté. Et tous les plateaux sont maintenant gratuits !' : "C'est déjà sur ton compte. Fais un tour à la boutique !"}</p>
        <button className="btn btn-gold" onClick={() => setBonus(null)}>Super, merci !</button>
      </div>
    </div>
  );
}
