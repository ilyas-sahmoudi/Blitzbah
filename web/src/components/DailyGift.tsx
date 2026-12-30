import { useEffect, useState } from 'react';
import { DAILY_GIFTS, giftStatus } from '../../../shared/economy';
import { ui } from '../game/sound';
import { useProfile } from '../store/profile';
import { act } from '../store/wallet';
import './DailyGift.css';

// Le bouton 🎁 de la barre du haut peut rouvrir la fenêtre après « Plus tard »
const openers = new Set<() => void>();
let dismissed = false;
export const openDailyGift = () => openers.forEach((f) => f());
export const useGiftAvailable = () => giftStatus(useProfile()).available;

// Cadeau du jour : s'ouvre à la première visite de chaque jour (après minuit) tant qu'il n'est pas récupéré.
export function DailyGift() {
  const profile = useProfile();
  const st = giftStatus(profile);
  // « Plus tard » : la fenêtre ne revient pas avant la prochaine visite (ou un clic sur 🎁)
  const [closed, setClosedState] = useState(dismissed);
  const setClosed = (v: boolean) => { dismissed = v; setClosedState(v); };
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState<{ coins: number; gems: number } | null>(null);
  useEffect(() => { const f = () => { setGot(null); setClosed(false); }; openers.add(f); return () => { openers.delete(f); }; }, []);
  if (closed || (!st.available && !got)) return null;

  const day = st.day;          // après la récupération, giftStatus donne le jour récupéré
  const label = (g: { coins: number; gems: number }) =>
    [g.coins ? `${g.coins} 🪙` : '', g.gems ? `${g.gems} 💎` : ''].filter(Boolean).join(' + ');

  const take = async () => {
    setBusy(true);
    const gain = await act({ type: 'daily-gift' });
    setBusy(false);
    if (gain) { ui('tab'); setGot({ coins: gain.coins, gems: gain.gems }); }
  };

  return (
    <div className="overlay">
      <div className="dialog panel gift-dialog" role="dialog" aria-label="Cadeau du jour">
        <div className="gift-head">
          <span className="gift-box" aria-hidden="true">🎁</span>
          <h2>{got ? 'Cadeau récupéré !' : 'Ton cadeau du jour'}</h2>
          <p className="muted">
            {got ? `+ ${label(got)} sur ton compte. Reviens demain pour le jour ${day % DAILY_GIFTS.length + 1}.`
                 : 'Reviens chaque jour : la série monte jusqu\u2019au jour 7. Si tu manques un jour, elle repart au jour 1.'}
          </p>
        </div>
        <div className="gift-days">
          {DAILY_GIFTS.map((g, i) => {
            const n = i + 1;
            const state = n < day || (got && n === day) ? 'done' : n === day ? 'today' : 'next';
            return (
              <div key={n} className={`gift-day ${state} ${n === DAILY_GIFTS.length ? 'big' : ''}`}>
                <span className="gift-n">Jour {n}</span>
                <span className="gift-icon" aria-hidden="true">{state === 'done' ? '✓' : n === DAILY_GIFTS.length ? '👑' : g.gems ? '💎' : '🪙'}</span>
                <span className="gift-amount">{label(g)}</span>
              </div>
            );
          })}
        </div>
        <div className="dialog-buttons">
          {got
            ? <button className="btn btn-gold" onClick={() => setClosed(true)}>Super !</button>
            : <>
                <button className="btn" onClick={() => setClosed(true)}>Plus tard</button>
                <button className="btn btn-gold" disabled={busy} onClick={take}>{busy ? '…' : `Récupérer ${label(DAILY_GIFTS[day - 1])}`}</button>
              </>}
        </div>
      </div>
    </div>
  );
}
