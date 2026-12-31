import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useSession } from '../store/auth';
import { levelOf, useProfile } from '../store/profile';
import { AuthDialog, ProfileMenu } from './AuthDialog';
import { AnimatedNumber } from './AnimatedNumber';
import { useClaimable } from '../store/missions';
import { openDailyGift, useGiftAvailable } from './DailyGift';
import { useCosmetics } from '../store/shop';
import { Avatar } from './Avatar';
import { openChat, useUnread } from '../store/chat';
import { setShopView } from '../store/nav';
import { eventsClaimable } from '../store/events';
import { spinFree } from '../../../shared/economy';
import './TopBar.css';
import { LogoBadge } from './LogoBadge';

export type Tab = 'home' | 'shop' | 'missions' | 'ranking' | 'puzzles' | 'more';

const TABS: { id: Tab; label: string; badge?: string }[] = [
  { id: 'home', label: 'Accueil' },
  { id: 'shop', label: 'Boutique', badge: 'Promo !' },
  { id: 'missions', label: 'Missions' },
  { id: 'puzzles', label: 'Puzzles' },
  { id: 'ranking', label: 'Classement' },
  { id: 'more', label: 'Plus' },
];

export function TopBar({ tab, onTab }: { tab: Tab | null; onTab: (t: Tab) => void }) {
  const p = useProfile();
  const look = useCosmetics();
  const claimable = useClaimable();
  const gift = useGiftAvailable();
  const session = useSession();
  const [panel, setPanel] = useState<'auth' | 'signup' | 'menu' | null>(null);
  const unread = useUnread();
  const { level, progress } = levelOf(p.xp);
  const free = !!session && spinFree(p);
  const plusDots = (free ? 1 : 0) + eventsClaimable(p);
  // le « + » mène aux achats (à part, et fermés pour l'instant)
  const openPremium = () => { setShopView('premium'); onTab('shop'); };
  return (
    <header className="topbar">
      <div className="topbar-row">
        <button className="brand" onClick={() => onTab('home')} title="Blitzbah" aria-label="Blitzbah">
          <LogoBadge className="brand-logo" />
        </button>
        <div className="currencies">
          <div className="currency" title="Jetons : gagnés en jouant">
            <span className="coin">🪙</span>
            <AnimatedNumber value={p.coins} />
            <button className="plus" aria-label="Obtenir des jetons" onClick={openPremium}>+</button>
          </div>
          <div className="currency" title="Gemmes : récompenses rares">
            <span className="coin">💎</span>
            <AnimatedNumber value={p.gems} />
            <button className="plus" aria-label="Obtenir des gemmes" onClick={openPremium}>+</button>
          </div>
        </div>
        <div className="top-icons">
          <button className="icon-btn" title={gift ? 'Cadeau du jour à récupérer' : 'Récompenses à réclamer'} onClick={() => (gift ? openDailyGift() : onTab('missions'))}>
            🎁{claimable + (gift ? 1 : 0) > 0 && <span className="dot">{claimable + (gift ? 1 : 0)}</span>}
          </button>
          {session && (
            <button className="icon-btn chat-btn" title="Discussions : amis et clan" onClick={() => openChat()}>
              💬{unread > 0 && <span className="dot">{unread > 99 ? '99+' : unread}</span>}
            </button>
          )}
          <button className="player" title={session ? 'Mon compte' : 'Se connecter'} onClick={() => setPanel(session ? 'menu' : 'auth')}>
            <Avatar emoji={look.avatar} frame={look.frame} size={38} />
            <span className="player-text">
              <b>{session ? p.name : 'Invité'}</b>
              <span className="level">
                Niv. {level}
                <span className="xp"><i style={{ width: `${progress * 100}%` }} /></span>
              </span>
            </span>
          </button>
          {!session && <button className="login-chip ghost" onClick={() => setPanel('auth')}>Se connecter</button>}
          {!session && <button className="signup-chip" onClick={() => setPanel('signup')}>Créer un compte</button>}
        </div>
      </div>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => onTab(t.id)}>
            {t.label}
            {t.badge && <span className="tab-badge">{t.badge}</span>}
            {t.id === 'missions' && claimable > 0 && <span className="dot tab-dot" aria-label={`${claimable} récompense(s) à réclamer`}>{claimable}</span>}
            {t.id === 'more' && plusDots > 0 && <span className="dot tab-dot" aria-label="Tour de roue gratuit">{plusDots}</span>}
          </button>
        ))}
      </nav>
      {panel === 'auth' && createPortal(<AuthDialog onClose={() => setPanel(null)} />, document.body)}
      {panel === 'signup' && createPortal(<AuthDialog initialMode="register" onClose={() => setPanel(null)} />, document.body)}
      {panel === 'menu' && createPortal(<ProfileMenu onClose={() => setPanel(null)} />, document.body)}
    </header>
  );
}
