import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n';
import { call, useSession } from '../store/auth';
import { inviteFriend, markOnline, useLobby, type Opponent } from '../store/online';
import { itemById } from '../store/shop';
import type { OnlineSetup } from '../game/useOnlineGame';
import { Avatar } from './Avatar';
import { AuthDialog } from './AuthDialog';
import { openPlayer } from './PlayerProfile';
import { toast } from './Toast';
import './FriendDuel.css';

type Friend = Opponent & { online: boolean };
interface Friends { friends: Friend[]; incoming: Opponent[]; outgoing: Opponent[] }
const TIMES = [{ label: '3 + 2', base: 180, inc: 2 }, { label: '5 + 3', base: 300, inc: 3 }, { label: '10 min', base: 600, inc: 0 }, { label: '15 + 10', base: 900, inc: 10 }];
const fail = (e: unknown) => toast((e as Error).message, 'error');

// Le lien à partager : l'ami l'ouvre et arrive directement dans la partie
export const joinLink = (code: string) => `${location.origin}/?join=${code}`;

// Écouteur au niveau de l'appli : ouvre la fenêtre quand on demande un duel (accueil, chat, profil)
export function FriendDuelHost({ onOnline, hidden }: { onOnline: (s: OnlineSetup) => void; hidden: boolean }) {
  const [open, setOpen] = useState<{ friend: string } | null>(null);
  useEffect(() => {
    const on = (e: Event) => setOpen({ friend: (e as CustomEvent<string>).detail });
    window.addEventListener('blitz-duel', on);
    return () => window.removeEventListener('blitz-duel', on);
  }, []);
  if (!open || hidden) return null;
  return createPortal(<FriendDuel focus={open.friend} onOnline={(s) => { setOpen(null); onOnline(s); }} onClose={() => setOpen(null)} />, document.body);
}

export function FriendDuel({ focus, onOnline, onClose }: { focus?: string; onOnline: (s: OnlineSetup) => void; onClose: () => void }) {
  const session = useSession();
  const lobby = useLobby();
  const [data, setData] = useState<Friends | null>(null);
  const [time, setTime] = useState(1);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [stranger, setStranger] = useState<string | null>(null);   // joueur ouvert depuis un profil, pas encore ami

  useEffect(() => {
    if (!session) return;
    call<Friends>('/friends').then((d) => { setData(d); markOnline(d.friends.filter((f) => f.online).map((f) => f.id)); }).catch(fail);
  }, [session?.user.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!focus || !data || data.friends.some((f) => f.id === focus) || focus === session?.user.id) { setStranger(null); return; }
    call<{ name: string }>(`/players/${focus}`).then((pl) => setStranger(pl.name)).catch(() => setStranger(null));
  }, [focus, data, session?.user.id]);

  if (!session) return <AuthDialog onClose={onClose} />;
  const isOnline = (id: string) => lobby.online.includes(id);
  const friends = [...(data?.friends ?? [])].sort((a, b) => Number(b.id === focus) - Number(a.id === focus) || Number(isOnline(b.id)) - Number(isOnline(a.id)));
  const tc = TIMES[time];

  const challenge = async (f: Friend) => {
    if (busy) return;
    setBusy(true);
    try {
      const { code: c } = await call<{ code: string }>('/games/code', { method: 'POST' });
      onOnline({ code: c, create: true, base: tc.base, inc: tc.inc });
      setTimeout(() => inviteFriend(f.id, c, tc.base, tc.inc), 900);   // le temps que la partie existe
      toast(t('Défi envoyé à {name}', { name: f.name }), 'ok');
    } catch (e) { fail(e); setBusy(false); }
  };
  // une partie privée : on partage le lien (WhatsApp, Messenger…) ou le code
  const shareGame = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { code: c } = await call<{ code: string }>('/games/code', { method: 'POST' });
      const link = joinLink(c);
      const text = t('Je te défie aux échecs sur Blitzbah ! Code : {code}', { code: c });
      try {
        if (navigator.share) await navigator.share({ title: 'Blitzbah', text, url: link });
        else { await navigator.clipboard.writeText(`${text} ${link}`); toast('Lien copié : envoie-le à ton ami !', 'ok'); }
      } catch { /* partage annulé : la partie attend quand même */ }
      onOnline({ code: c, create: true, base: tc.base, inc: tc.inc });
    } catch (e) { fail(e); setBusy(false); }
  };
  const join = () => {
    const c = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(c)) { toast('Le code fait 6 caractères.', 'error'); return; }
    onOnline({ code: c });
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try { setData(await call<Friends>('/friends', { method: 'POST', body: JSON.stringify({ name }) })); setName(''); toast('Demande envoyée !', 'ok'); }
    catch (err) { fail(err); }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog panel duel-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="duel-hero" aria-hidden><span className="duel-k left">♞</span><span className="duel-vs">VS</span><span className="duel-k right">♞</span></div>
        <h2>1 contre 1 avec un ami</h2>
        <p className="muted">Partie amicale en ligne : choisis la cadence, puis défie un ami ou partage un lien.</p>
        <div className="chips duel-times">
          {TIMES.map((x, i) => <button key={x.label} className={`chip ${time === i ? 'on' : ''}`} onClick={() => setTime(i)}>⏱ {x.label}</button>)}
        </div>

        <h3 className="duel-sub">Tes amis</h3>
        {!data ? <div className="spinner center" /> : friends.length === 0 ? (
          <p className="muted duel-empty">Pas encore d&apos;amis. Ajoute-en un avec son pseudo, ou partage un lien juste en dessous.</p>
        ) : (
          <div className="duel-list">
            {friends.map((f, i) => (
              <div key={f.id} className={`duel-row ${f.id === focus ? 'focus' : ''}`} style={{ animationDelay: `${i * 50}ms` }}>
                <span className="duel-av"><Avatar emoji={itemById(f.avatar)?.avatar ?? '♞'} frame={itemById(f.frame)?.frame ?? 'none'} size={40} />
                  <i className={`duel-dot ${isOnline(f.id) ? 'on' : ''}`} /></span>
                <span className="duel-name clickable-name" onClick={() => openPlayer(f.id)}>
                  <b translate="no">{f.name}</b><small>{f.elo} Elo · {isOnline(f.id) ? t('en ligne') : t('hors ligne')}</small>
                </span>
                <button className="btn btn-gold" disabled={!isOnline(f.id) || busy} onClick={() => challenge(f)}
                        title={isOnline(f.id) ? '' : t('Ton ami doit être en ligne pour recevoir le défi. Sinon, partage-lui un lien.')}>⚔️ Défier</button>
              </div>
            ))}
          </div>
        )}
        {stranger && !(data?.outgoing ?? []).some((o) => o.id === focus) && (
          <div className="duel-row focus">
            <span className="duel-name"><b translate="no">{stranger}</b><small>{t('Pas encore ton ami : ajoute-le pour le défier.')}</small></span>
            <button className="btn btn-gold" onClick={async () => {
              try { setData(await call<Friends>('/friends', { method: 'POST', body: JSON.stringify({ name: stranger }) })); toast('Demande envoyée !', 'ok'); } catch (err) { fail(err); }
            }}>＋ Ajouter</button>
          </div>
        )}
        <form className="duel-add" onSubmit={add}>
          <input value={name} maxLength={20} placeholder={t('Pseudo de ton ami')} onChange={(e) => setName(e.target.value)} />
          <button className="btn" type="submit">＋ Ajouter</button>
        </form>

        <h3 className="duel-sub">Ou avec un lien</h3>
        <button className="btn btn-violet duel-share" onClick={shareGame} disabled={busy}>🔗 Créer une partie et envoyer le lien</button>
        <div className="duel-join">
          <input value={code} maxLength={6} placeholder="CODE" onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter') join(); }} />
          <button className="btn" onClick={join}>Rejoindre</button>
        </div>
        <div className="dialog-buttons"><button className="btn" onClick={onClose}>Fermer</button></div>
      </div>
    </div>
  );
}
