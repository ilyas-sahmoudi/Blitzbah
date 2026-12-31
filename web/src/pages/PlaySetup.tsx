import { useState } from 'react';
import { openPlacement, placementWanted } from '../store/placement';
import { createPortal } from 'react-dom';
import { AuthDialog } from '../components/AuthDialog';
import { toast } from '../components/Toast';
import { LEVELS, type Setup } from '../game/useGame';
import { AI_COINS as REWARDS } from '../../../shared/economy';
import { BOT_ELO, closestBotLevel } from '../../../shared/elo';
import { GUEST_START_ELO, useProfile } from '../store/profile';
import type { OnlineSetup } from '../game/useOnlineGame';
import { openDuel } from '../store/nav';
import { call, useSession } from '../store/auth';
import { t } from '../i18n';
import './PlaySetup.css';

const TIMES = [
  { label: 'Bullet', detail: '1 min', base: 60, inc: 0 },
  { label: 'Blitz', detail: '3 + 2', base: 180, inc: 2 },
  { label: 'Blitz', detail: '5 + 3', base: 300, inc: 3 },
  { label: 'Rapide', detail: '10 min', base: 600, inc: 0 },
  { label: 'Rapide', detail: '15 + 10', base: 900, inc: 10 },
  { label: 'Libre', detail: 'sans limite', base: 0, inc: 0 },
];

interface Props {
  onStart: (s: Setup) => void;
  onOnline: (s: OnlineSetup) => void;
  onQuick: (base: number, inc: number) => void;
  onClose: () => void;
  initialMode?: 'ai' | 'online' | 'local';
}

export function PlaySetup({ onStart, onOnline, onQuick, onClose, initialMode = 'ai' }: Props) {
  const [mode, setMode] = useState<'ai' | 'online' | 'local'>(initialMode);
  const session = useSession();
  const [online, setOnline] = useState<'quick' | 'friend'>('quick');
  const [code, setCode] = useState('');
  const [login, setLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const onlineTimes = TIMES.filter((t) => t.base > 0);
  const [otime, setOtime] = useState(2);

  const createCode = async () => {
    setBusy(true);
    try {
      const { code: c } = await call<{ code: string }>('/games/code', { method: 'POST' });
      const t = onlineTimes[otime];
      onOnline({ code: c, create: true, base: t.base, inc: t.inc });
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  const join = () => {
    const c = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(c)) { toast('Le code fait 6 caractères.', 'error'); return; }
    onOnline({ code: c });
  };
  const profile = useProfile();
  // L'IA est choisie selon l'Elo : celui du compte, ou celui estimé pour l'invité dans ce navigateur
  const myElo = session ? session.user.aiElo ?? 800 : profile.guestElo ?? GUEST_START_ELO;
  const level = closestBotLevel(myElo);
  const [color, setColor] = useState<'w' | 'b' | 'r'>('w');
  const [time, setTime] = useState(2);

  const start = () => {
    if (mode === 'online') return;
    const c = color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    onStart({ mode, level, color: c, base: TIMES[time].base, inc: TIMES[time].inc });
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="setup panel" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Fermer">✕</button>
        <h2>Nouvelle partie</h2>

        <div className="modes">
          <button className={`mode ${mode === 'ai' ? 'on' : ''}`} onClick={() => setMode('ai')}>
            <span>🤖</span><b>Contre l'IA</b><small>Jusqu'à 100 🪙</small>
          </button>
          <button className={`mode ${mode === 'online' ? 'on' : ''}`} onClick={() => setMode('online')}>
            <span>🌐</span><b>En ligne</b><small>Elo et amis</small>
          </button>
          <button className={`mode ${mode === 'local' ? 'on' : ''}`} onClick={() => setMode('local')}>
            <span>👥</span><b>À deux</b><small>Même écran</small>
          </button>
        </div>

        {mode !== 'local' && placementWanted(session?.user) && (
          <button className="setup-placement" onClick={() => { onClose(); openPlacement(); }}>
            <span aria-hidden>🎓</span>
            <span>{t('Pas encore de niveau ? Fais le test du coach (5 min) pour commencer à ton vrai Elo.')}</span>
            <b>→</b>
          </button>
        )}

        {mode === 'ai' && (
          <>
            <h3>Ton adversaire</h3>
            <div className="ai-match">
              <span className="ai-face">🤖</span>
              <div className="ai-info">
                <b>IA {LEVELS[level]} <small>· {BOT_ELO[level]} Elo</small></b>
                <span className="lv-bars" aria-hidden>{Array.from({ length: LEVELS.length }, (_, k) => <i key={k} className={k <= level ? 'on' : ''} />)}</span>
                <small className="muted">Choisie selon ton Elo ({myElo}) · victoire : +{REWARDS[level]} 🪙</small>
              </div>
            </div>
            <p className="muted online-info">{session
              ? <>Partie classée : gagne pour monter, et l&apos;IA deviendra plus forte avec toi.</>
              : <>En invité, ton Elo est gardé dans ce navigateur. Connecte-toi pour qu&apos;il compte dans le classement.</>}</p>
            <h3>Votre couleur</h3>
            <div className="chips">
              <button className={`chip ${color === 'w' ? 'on' : ''}`} onClick={() => setColor('w')}>
                <img src="/pieces/wK.svg" alt="" /> Blancs
              </button>
              <button className={`chip ${color === 'r' ? 'on' : ''}`} onClick={() => setColor('r')}>🎲 Au hasard</button>
              <button className={`chip ${color === 'b' ? 'on' : ''}`} onClick={() => setColor('b')}>
                <img src="/pieces/bK.svg" alt="" /> Noirs
              </button>
            </div>
          </>
        )}

        {mode !== 'online' ? (
          <>
            <h3>Cadence</h3>
            <div className="chips times">
              {TIMES.map((t, i) => (
                <button key={i} className={`chip ${time === i ? 'on' : ''}`} onClick={() => setTime(i)}>
                  {t.label}<small>{t.detail}</small>
                </button>
              ))}
            </div>
          </>
        ) : !session ? (
          <div className="online-soon">
            <p>Connecte-toi pour jouer en ligne : parties classées, défis entre amis et classement Elo.</p>
            <button className="btn btn-gold" onClick={() => setLogin(true)}>Se connecter</button>
          </div>
        ) : (
          <>
            <div className="chips">
              <button className={`chip ${online === 'quick' ? 'on' : ''}`} onClick={() => setOnline('quick')}>⚡ Partie rapide</button>
              <button className={`chip ${online === 'friend' ? 'on' : ''}`} onClick={() => setOnline('friend')}>👥 Avec un ami</button>
            </div>
            <h3>Cadence</h3>
            <div className="chips times">
              {onlineTimes.map((t, i) => (
                <button key={i} className={`chip ${otime === i ? 'on' : ''}`} onClick={() => setOtime(i)}>
                  {t.label}<small>{t.detail}</small>
                </button>
              ))}
            </div>
            {online === 'quick' ? (
              <p className="muted online-info">Partie classée contre un joueur de ton niveau · ton Elo : <b>{session.user.elo}</b></p>
            ) : (
              <div className="friend-box">
                <button className="btn btn-gold" onClick={() => { onClose(); openDuel(); }}>👥 Défier un de mes amis</button>
                <button className="btn btn-violet" onClick={createCode} disabled={busy}>Créer une partie et avoir un code</button>
                <div className="join-row">
                  <input value={code} maxLength={6} placeholder="CODE" onChange={(e) => setCode(e.target.value.toUpperCase())}
                         onKeyDown={(e) => e.key === 'Enter' && join()} />
                  <button className="btn" onClick={join}>Rejoindre</button>
                </div>
              </div>
            )}
          </>
        )}

        {mode !== 'online' && <button className="btn btn-gold start shine" onClick={start}>Jouer</button>}
        {mode === 'online' && session && online === 'quick' && (
          <button className="btn btn-gold start shine" onClick={() => onQuick(onlineTimes[otime].base, onlineTimes[otime].inc)}>
            Chercher un adversaire
          </button>
        )}
        {login && createPortal(<AuthDialog onClose={() => setLogin(false)} />, document.body)}
      </div>
    </div>
  );
}
