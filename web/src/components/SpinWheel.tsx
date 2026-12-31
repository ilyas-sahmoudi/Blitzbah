import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n';
import { useSession } from '../store/auth';
import { useProfile } from '../store/profile';
import { equip, findItem, type Item } from '../store/shop';
import { revealSpin, spinWheel, type SpinResult } from '../store/wallet';
import { SPIN_COST, SPIN_SEGMENTS, spinFree, spinPool } from '../../../shared/economy';
import { ui } from '../game/sound';
import { Preview } from './ItemPreview';
import { VictoryEffect } from './Avatar';
import { AuthDialog } from './AuthDialog';
import { toast } from './Toast';
import './SpinWheel.css';

const SEG = 360 / SPIN_SEGMENTS.length;
const RARITY: Record<string, { color: string; dark: string; stars: string }> = {
  commun: { color: '#b9c0ca', dark: '#5d6570', stars: '★' },
  rare: { color: '#5b9dff', dark: '#1d4fb8', stars: '★★' },
  épique: { color: '#b07bff', dark: '#5a2bb5', stars: '★★★' },
  légendaire: { color: '#ffd86b', dark: '#a8781a', stars: '★★★★' },
};
const easeOut = (x: number) => 1 - Math.pow(1 - x, 4);

// Part de la roue en SVG (de l'angle a à b, depuis le haut, dans le sens des aiguilles)
function slice(i: number) {
  const r = 100, a = (i * SEG - 90) * Math.PI / 180, b = ((i + 1) * SEG - 90) * Math.PI / 180;
  return `M 0 0 L ${r * Math.cos(a)} ${r * Math.sin(a)} A ${r} ${r} 0 0 1 ${r * Math.cos(b)} ${r * Math.sin(b)} Z`;
}

export function SpinWheel({ onClose }: { onClose?: () => void }) {
  const session = useSession();
  const p = useProfile();
  const free = !!session && spinFree(p);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [prize, setPrize] = useState<{ item?: Item; coins?: number } | null>(null);
  const [auth, setAuth] = useState(false);
  const raf = useRef(0);
  // quitter la roue pendant qu'elle tourne : le lot est quand même ajouté
  useEffect(() => () => { cancelAnimationFrame(raf.current); revealSpin(); }, []);
  const left = (['commun', 'rare', 'épique', 'légendaire'] as const).reduce((n, r) => n + spinPool(p, r).length, 0);

  const spin = async () => {
    if (!session) { setAuth(true); return; }
    if (spinning) return;
    const paid = !free;
    if (paid && p.coins < SPIN_COST) { toast(t('Il te faut {n} 🪙 pour un tour.', { n: SPIN_COST }), 'error'); return; }
    setSpinning(true);
    const res: SpinResult | null = await spinWheel(paid);
    if (!res) { setSpinning(false); return; }
    // la roue s'arrête avec le centre de la bonne part sous la flèche, après plusieurs tours
    const offset = (Math.random() - 0.5) * SEG * 0.6;
    const target = 360 - (res.segment * SEG + SEG / 2) + offset;
    const from = angle % 360;
    const to = from + 360 * 6 + ((target - from) % 360 + 360) % 360;
    const start = performance.now(), duration = 4800;
    let lastSeg = Math.floor(from / SEG);
    const frame = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      const a = from + (to - from) * easeOut(k);
      setAngle(a);
      const seg = Math.floor(a / SEG);
      if (seg !== lastSeg) { lastSeg = seg; ui('tick'); }
      if (k < 1) raf.current = requestAnimationFrame(frame);
      else {
        revealSpin();
        setSpinning(false);
        setPrize({ item: res.item ? findItem(res.item) : undefined, coins: res.coins });
      }
    };
    raf.current = requestAnimationFrame(frame);
  };

  return (
    <div className="spin">
      <div className="spin-head">
        <h2>🎡 Roue de la chance</h2>
        <p className="muted">Gagne des styles de pièces, des effets de coup et des cadres, dont des objets qu&apos;on ne trouve qu&apos;ici.</p>
      </div>
      <div className={`wheel-wrap ${spinning ? 'is-spinning' : ''}`}>
        <span className="wheel-pointer" aria-hidden />
        <svg className="wheel" viewBox="-110 -110 220 220" style={{ transform: `rotate(${angle}deg)` }} aria-hidden>
          <defs>
            {SPIN_SEGMENTS.map((r, i) => (
              <radialGradient key={i} id={`seg-${i}`} cx="0" cy="0" r="100" gradientUnits="userSpaceOnUse">
                <stop offset="0.15" stopColor={RARITY[r].dark} />
                <stop offset="1" stopColor={RARITY[r].color} />
              </radialGradient>
            ))}
          </defs>
          <circle r="108" className="wheel-rim" />
          {SPIN_SEGMENTS.map((r, i) => {
            const mid = i * SEG + SEG / 2;
            return (
              <g key={i}>
                <path d={slice(i)} fill={`url(#seg-${i})`} stroke="rgba(0,0,0,.45)" strokeWidth="1.2" />
                {/* le nom près du bord (là où la part est large), les étoiles plus au centre ;
                    en bas de la roue, le texte est retourné pour se lire à l'endroit */}
                <g transform={`rotate(${mid}) translate(0 -82)${mid > 90 && mid < 270 ? ' rotate(180)' : ''}`}>
                  <text className="seg-label" textAnchor="middle" y={mid > 90 && mid < 270 ? 7 : 0} {...(t(r).length > 6 ? { textLength: 48, lengthAdjust: 'spacingAndGlyphs' } : {})}>{t(r)}</text>
                  <text className="seg-stars" textAnchor="middle" y={mid > 90 && mid < 270 ? -12 : 17}>{RARITY[r].stars}</text>
                </g>
              </g>
            );
          })}
          {Array.from({ length: SPIN_SEGMENTS.length }, (_, i) => {
            const a = (i * SEG - 90) * Math.PI / 180;
            return <circle key={i} className="wheel-stud" cx={104 * Math.cos(a)} cy={104 * Math.sin(a)} r="3" />;
          })}
        </svg>
        <button className="wheel-hub" onClick={spin} disabled={spinning} aria-label="Tourner la roue">
          <span>{spinning ? '…' : 'GO'}</span>
        </button>
      </div>
      <div className="spin-actions">
        <button className="btn btn-gold shine" onClick={spin} disabled={spinning}>
          {!session ? 'Se connecter pour tourner' : free ? 'Tourner gratuitement' : t('Tourner pour {n} 🪙', { n: SPIN_COST })}
        </button>
        <small className="muted">
          {session ? (free ? 'Un tour gratuit chaque jour.' : 'Tour gratuit déjà utilisé : il revient demain à minuit.') : 'Un tour gratuit chaque jour avec un compte.'}
          {' '}{t('Encore {n} objets à gagner.', { n: left })}
        </small>
        <div className="spin-odds">
          {(['commun', 'rare', 'épique', 'légendaire'] as const).map((r) => (
            <span key={r} style={{ color: RARITY[r].color }}>{RARITY[r].stars} {t(r)}</span>
          ))}
        </div>
        <p className="muted spin-note">La roue ne coûte que des jetons gagnés en jouant, jamais d&apos;argent réel.</p>
      </div>
      {onClose && <button className="btn spin-close" onClick={onClose}>Fermer</button>}
      {prize && createPortal(
        <div className="overlay" onClick={() => setPrize(null)}>
          <VictoryEffect kind="confetti" />
          <div className={`dialog panel spin-prize ${prize.item ? `r-${prize.item.rarity.replace('é', 'e')}` : ''}`} onClick={(e) => e.stopPropagation()}>
            <span className="kicker">Tu as gagné !</span>
            {prize.item ? (
              <>
                <div className="buy-preview"><Preview item={prize.item} big /></div>
                <span className="rarity">{t(prize.item.rarity)}</span>
                <h2>{t(prize.item.name)}</h2>
                <p className="muted">{t(prize.item.desc)}</p>
                <div className="dialog-buttons">
                  <button className="btn" onClick={() => setPrize(null)}>Plus tard</button>
                  <button className="btn btn-gold" onClick={() => { equip(prize.item!); setPrize(null); }}>Équiper</button>
                </div>
              </>
            ) : (
              <>
                <div className="prize-coins">🪙</div>
                <h2>{t('{n} jetons', { n: prize.coins ?? 0 })}</h2>
                <p className="muted">Tu as déjà tous les objets de la roue : voici des jetons à la place.</p>
                <div className="dialog-buttons"><button className="btn btn-gold" onClick={() => setPrize(null)}>Super !</button></div>
              </>
            )}
          </div>
        </div>, document.body)}
      {auth && createPortal(<AuthDialog onClose={() => setAuth(false)} />, document.body)}
    </div>
  );
}
