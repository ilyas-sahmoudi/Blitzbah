import { useState } from 'react';
import { openPlacement, placementWanted } from '../store/placement';
import { createPortal } from 'react-dom';
import { t, useLang } from '../i18n';
import { useSession } from '../store/auth';
import { levelOf, useProfile } from '../store/profile';
import { useCosmetics } from '../store/shop';
import { takeMoreView, type MoreView } from '../store/nav';
import { TROPHIES, spinFree } from '../../../shared/economy';
import { countryName, flagOf } from '../data/countries';
import { Avatar } from '../components/Avatar';
import { AdminPanel } from '../components/AdminPanel';
import { AuthDialog } from '../components/AuthDialog';
import { LangPicker } from '../components/LangPicker';
import { Library } from '../components/Library';
import { MusicPanel } from '../components/MusicPlayer';
import { openPlayer } from '../components/PlayerProfile';
import { ProfileDialog } from '../components/ProfileDialog';
import { SpinWheel } from '../components/SpinWheel';
import { Events } from '../components/Events';
import { eventsClaimable, useNow } from '../store/events';
import { ThemePicker } from '../components/ThemePicker';
import { toast } from '../components/Toast';
import { CONTACT } from './Legal';
import './More.css';

type Panel = 'music' | 'theme' | 'lang' | 'profile' | 'admin' | 'help' | 'auth' | 'signup' | null;

// Onglet « Plus » : la carte du joueur et toutes les tuiles de réglages, d'aide et de bonus.
export function More({ onPlayLevel, onLegal }: { onPlayLevel: (level: number) => void; onLegal: (page: 'terms' | 'privacy') => void }) {
  const session = useSession();
  const p = useProfile();
  const look = useCosmetics();
  const lang = useLang();
  const [view, setView] = useState<MoreView>(() => takeMoreView());
  const [panel, setPanel] = useState<Panel>(null);
  const { level, progress } = levelOf(p.xp);
  const trophies = TROPHIES.filter((tr) => (p.progress?.total?.[tr.stat] ?? 0) >= tr.goal);
  const country = session?.user.details?.country;
  const free = !!session && spinFree(p);
  const now = useNow();
  const evReady = eventsClaimable(p, now);

  const invite = async () => {
    const url = location.origin;
    const text = t('Viens jouer aux échecs avec moi sur Blitzbah !');
    try {
      if (navigator.share) { await navigator.share({ title: 'Blitzbah', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast('Lien copié : envoie-le à tes amis !', 'ok');
    } catch { /* partage annulé */ }
  };

  const tiles: { id: string; icon: string; title: string; sub: string; dot?: boolean; count?: number; onClick: () => void; hidden?: boolean }[] = [
    { id: 'events', icon: '🎆', title: 'Événements', sub: evReady ? 'Une récompense t\u2019attend !' : 'Défis limités, objets uniques', dot: evReady > 0, count: evReady, onClick: () => setView('events') },
    { id: 'spin', icon: '🎡', title: 'Roue de la chance', sub: free ? 'Tour gratuit disponible !' : 'Gagne des skins de pièces', dot: free, onClick: () => setView('spin') },
    { id: 'library', icon: '📚', title: 'Bibliothèque', sub: 'Un livre par thème', onClick: () => setView('library') },
    { id: 'placement', icon: '🎓', title: 'Test de niveau', sub: 'Le coach trouve ton vrai Elo', dot: placementWanted(session?.user), onClick: openPlacement },
    { id: 'profile', icon: '👤', title: 'Mon profil', sub: 'Avatar, pays, informations', onClick: () => setPanel(session ? 'profile' : 'auth') },
    { id: 'music', icon: '🎵', title: 'Musique', sub: 'Morceaux et volume', onClick: () => setPanel('music') },
    { id: 'theme', icon: '🎨', title: 'Thème', sub: 'Les couleurs de l\u2019appli', onClick: () => setPanel('theme') },
    { id: 'lang', icon: '🌐', title: 'Langue', sub: 'Français, English, الدارجة', onClick: () => setPanel('lang') },
    { id: 'invite', icon: '✉️', title: 'Inviter des amis', sub: 'Partage le lien du jeu', onClick: invite },
    { id: 'help', icon: '❓', title: 'Aide', sub: 'Les questions fréquentes', onClick: () => setPanel('help') },
    { id: 'support', icon: '🎧', title: 'Support', sub: 'Écris-nous', onClick: () => { location.href = `mailto:${CONTACT}?subject=Blitzbah`; } },
    { id: 'legal', icon: '📄', title: 'Conditions et confidentialité', sub: 'Tes droits et tes données', onClick: () => onLegal('terms') },
    { id: 'admin', icon: '🛡️', title: 'Admin', sub: 'Joueurs et signalements', onClick: () => setPanel('admin'), hidden: !session?.user.admin },
  ];

  return (
    <main className="more">
      {view !== 'menu' ? (
        <section className="more-sub panel">
          <button className="btn more-back" onClick={() => setView('menu')}>← Plus</button>
          {view === 'spin' ? <SpinWheel /> : view === 'events' ? <Events /> : <Library onPlayLevel={onPlayLevel} />}
        </section>
      ) : (
        <div className="more-layout">
          <aside className="me-card panel">
            <div className="pc-banner" />
            <Avatar emoji={look.avatar} frame={look.frame} size={96} />
            <h2 translate="no">{session ? p.name : t('Invité')}</h2>
            {country && flagOf(country) && <span className="pc-country">{flagOf(country)} {countryName(country, lang)}</span>}
            <div className="pc-level">
              <span>{t('Niveau {n}', { n: level })}</span>
              <span className="xp"><i style={{ width: `${progress * 100}%` }} /></span>
            </div>
            <div className="pc-badges">
              <span title="Défi des 7 IA" className={(p.beaten?.length ?? 0) === 7 ? 'full' : ''}>🏅 {p.beaten?.length ?? 0}/7</span>
              <span title="Trophées">🏆 {trophies.length}/{TROPHIES.length}</span>
            </div>
            {trophies.length > 0 && <div className="pc-trophies">{trophies.slice(0, 8).map((tr) => <span key={tr.id} title={t(tr.name)}>{tr.icon}</span>)}</div>}
            {session ? (
              <button className="btn btn-gold" onClick={() => openPlayer(session.user.id)}>Voir mon profil public</button>
            ) : (
              <div className="pc-guest">
                <button className="btn btn-gold" onClick={() => setPanel('signup')}>Créer un compte</button>
                <button className="btn" onClick={() => setPanel('auth')}>Se connecter</button>
              </div>
            )}
          </aside>
          <section className="more-tiles">
            {tiles.filter((x) => !x.hidden).map((x, i) => (
              <button key={x.id} className={`more-tile ${x.id === 'spin' || x.id === 'events' ? 'shine' : ''}`} style={{ animationDelay: `${i * 45}ms` }} onClick={x.onClick}>
                {x.dot && <span className="dot tile-dot">{x.count ?? 1}</span>}
                <span className="mt-icon">{x.icon}</span>
                <span className="mt-text"><b>{x.title}</b><small>{x.sub}</small></span>
              </button>
            ))}
          </section>
        </div>
      )}
      {panel === 'music' && createPortal(<MusicPanel onClose={() => setPanel(null)} />, document.body)}
      {panel === 'theme' && createPortal(<ThemePicker onClose={() => setPanel(null)} />, document.body)}
      {panel === 'lang' && createPortal(<LangPicker onClose={() => setPanel(null)} />, document.body)}
      {panel === 'profile' && createPortal(<ProfileDialog onClose={() => setPanel(null)} />, document.body)}
      {panel === 'admin' && createPortal(<AdminPanel onClose={() => setPanel(null)} />, document.body)}
      {panel === 'auth' && createPortal(<AuthDialog onClose={() => setPanel(null)} />, document.body)}
      {panel === 'signup' && createPortal(<AuthDialog initialMode="register" onClose={() => setPanel(null)} />, document.body)}
      {panel === 'help' && createPortal(<HelpDialog onClose={() => setPanel(null)} />, document.body)}
    </main>
  );
}

const FAQ: [string, string][] = [
  ['Comment gagner des jetons ?', 'En jouant contre l\u2019IA, en finissant les missions du jour, avec le cadeau quotidien et le puzzle du jour.'],
  ['À quoi servent les gemmes ?', 'Elles achètent les objets les plus rares de la boutique. Tu en gagnes avec les trophées, les défis de la semaine et le puzzle du jour.'],
  ['C\u2019est quoi l\u2019Elo ?', 'Un nombre qui montre ton niveau. Tout le monde commence à 800 : il monte quand tu gagnes et baisse quand tu perds. L\u2019Elo contre l\u2019IA et l\u2019Elo en ligne sont séparés.'],
  ['Comment ouvrir les livres ?', 'Le livre Or est offert. Les autres s\u2019ouvrent quand tu bats sans aide le niveau de l\u2019IA indiqué sur le livre.'],
  ['La roue est-elle payante ?', 'Non. Tu as un tour gratuit chaque jour, puis chaque tour coûte des jetons gagnés en jouant. Jamais d\u2019argent réel.'],
  ['Ma progression est-elle gardée ?', 'Oui, avec un compte : tout est sauvegardé et tu retrouves ta partie sur ton téléphone comme sur ton ordinateur.'],
];

function HelpDialog({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog panel help-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>❓ Aide</h2>
        <div className="faq">
          {FAQ.map(([q, a], i) => (
            <div key={q} className={`faq-item ${open === i ? 'open' : ''}`}>
              <button onClick={() => setOpen(open === i ? -1 : i)}>{q}<span>{open === i ? '−' : '+'}</span></button>
              {open === i && <p>{a}</p>}
            </div>
          ))}
        </div>
        <p className="muted">{t('Une autre question ? Écris à {mail}.', { mail: CONTACT })}</p>
        <div className="dialog-buttons"><button className="btn btn-gold" onClick={onClose}>Fermer</button></div>
      </div>
    </div>
  );
}
