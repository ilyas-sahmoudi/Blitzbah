import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useSession } from '../store/auth';
import { levelOf, useProfile } from '../store/profile';
import { AdminPanel } from './AdminPanel';
import { AuthDialog, ProfileMenu } from './AuthDialog';
import { MusicPanel } from './MusicPlayer';
import { ThemePicker } from './ThemePicker';
import { LangPicker } from './LangPicker';
import { LANGS, useLang } from '../i18n';
import { useMusic } from '../game/musicEngine';
import { useClaimable } from '../store/missions';
import { openDailyGift, useGiftAvailable } from './DailyGift';
import { useCosmetics } from '../store/shop';
import { Avatar } from './Avatar';
import { openChat, useUnread } from '../store/chat';
import './TopBar.css';
import { LogoBadge } from './LogoBadge';

export type Tab = 'home' | 'shop' | 'missions' | 'ranking' | 'puzzles';

const TABS: { id: Tab; label: string; badge?: string }[] = [
  { id: 'home', label: 'Accueil' },
  { id: 'shop', label: 'Boutique', badge: 'Promo !' },
  { id: 'missions', label: 'Missions' },
  { id: 'puzzles', label: 'Puzzles' },
  { id: 'ranking', label: 'Classement' },
];

export function TopBar({ tab, onTab }: { tab: Tab | null; onTab: (t: Tab) => void }) {
  const p = useProfile();
  const look = useCosmetics();
  const claimable = useClaimable();
  const gift = useGiftAvailable();
  const session = useSession();
  const music = useMusic();
  const [panel, setPanel] = useState<'auth' | 'signup' | 'menu' | 'theme' | 'music' | 'admin' | 'lang' | null>(null);
  const lang = useLang();
  const unread = useUnread();
  const { level, progress } = levelOf(p.xp);
  // le « + » mène aux packs de la boutique
  const openPacks = () => { onTab('shop'); setTimeout(() => document.getElementById('packs')?.scrollIntoView({ behavior: 'smooth' }), 80); };
  return (
    <header className="topbar">
      <div className="topbar-row">
        <button className="brand" onClick={() => onTab('home')}>
          <LogoBadge className="brand-logo" />
          <span>SHMD <b className="gold-text">Chess</b></span>
        </button>
        <div className="currencies">
          <div className="currency" title="Jetons : gagnés en jouant">
            <span className="coin">🪙</span>
            <b>{p.coins.toLocaleString('fr-FR')}</b>
            <button className="plus" aria-label="Obtenir des jetons" onClick={openPacks}>+</button>
          </div>
          <div className="currency" title="Gemmes : récompenses rares">
            <span className="coin">💎</span>
            <b>{p.gems.toLocaleString('fr-FR')}</b>
            <button className="plus" aria-label="Obtenir des gemmes" onClick={openPacks}>+</button>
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
          <button className={`icon-btn ${music.status === 'playing' ? 'sound-on' : ''}`} title="Musique" onClick={() => setPanel('music')}>🎵</button>
          <button className="icon-btn" title="Thème" onClick={() => setPanel('theme')}>🎨</button>
          <button className="icon-btn lang-btn" title="Langue" onClick={() => setPanel('lang')} translate="no">🌐<span>{LANGS.find((l) => l.id === lang)?.short}</span></button>
          {session?.user.admin && <button className="icon-btn" title="Admin : qui est connecté" onClick={() => setPanel('admin')}>🛡️</button>}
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
          </button>
        ))}
      </nav>
      {panel === 'auth' && createPortal(<AuthDialog onClose={() => setPanel(null)} />, document.body)}
      {panel === 'signup' && createPortal(<AuthDialog initialMode="register" onClose={() => setPanel(null)} />, document.body)}
      {panel === 'theme' && createPortal(<ThemePicker onClose={() => setPanel(null)} />, document.body)}
      {panel === 'lang' && createPortal(<LangPicker onClose={() => setPanel(null)} />, document.body)}
      {panel === 'music' && createPortal(<MusicPanel onClose={() => setPanel(null)} />, document.body)}
      {panel === 'menu' && createPortal(<ProfileMenu onClose={() => setPanel(null)} />, document.body)}
      {panel === 'admin' && createPortal(<AdminPanel onClose={() => setPanel(null)} />, document.body)}
    </header>
  );
}
