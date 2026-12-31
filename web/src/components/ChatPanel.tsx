import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n';
import { call, useSession } from '../store/auth';
import {
  acceptRules, blockPlayer, closeChat, loadMessages, openChat, reportPlayer, rulesSeen, sendMessage, setChatTab, setCurrent,
  unblockPlayer, useChat, type Message, type Target,
} from '../store/chat';
import {
  CLAN_COLORS, CLAN_EMBLEMS, CLAN_MAX, createClan, joinClan, kickMember, leaveClan, loadClan, promoteMember, searchClans,
  updateClan, useClan, type Clan,
} from '../store/clan';
import { useLobby, type Opponent } from '../store/online';
import { itemById } from '../store/shop';
import { Avatar } from './Avatar';
import { toast } from './Toast';
import './ChatPanel.css';
import { openPlayer } from './PlayerProfile';

// Panneau de discussion : messages privés avec les amis, et le clan (chat, membres, réglages).
type Friend = Opponent & { online: boolean };
const face = (p: { avatar: string; frame: string }, size = 36) =>
  <Avatar emoji={itemById(p.avatar)?.avatar ?? '♞'} frame={itemById(p.frame)?.frame ?? 'none'} size={size} />;

function when(at: number) {
  const d = new Date(at), now = new Date();
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
const fail = (e: unknown) => toast((e as Error).message, 'error');

// Sur téléphone, le bouton du chat flotte en bas de l'écran (la barre du haut est déjà pleine).
export function ChatFab() {
  const session = useSession();
  const chat = useChat();
  const unread = (chat.overview?.dms.reduce((n, d) => n + d.unread, 0) ?? 0) + (chat.overview?.clan?.unread ?? 0);
  if (!session) return null;
  return (
    <>
      <div className="chat-fab-space" aria-hidden />
      {!chat.open && (
        <button className="chat-fab" title="Discussions : amis et clan" onClick={() => openChat()}>
          💬{unread > 0 && <span className="dot">{unread > 99 ? '99+' : unread}</span>}
        </button>
      )}
    </>
  );
}

export function ChatPanel() {
  const chat = useChat();
  const session = useSession();
  const [, force] = useState(0);
  useEffect(() => {
    if (!chat.open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') closeChat(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [chat.open]);
  if (!chat.open || !session) return null;
  const dmUnread = chat.overview?.dms.reduce((n, d) => n + d.unread, 0) ?? 0;
  const clanUnread = chat.overview?.clan?.unread ?? 0;
  return createPortal(
    <div className="chat-layer">
      <div className="chat-backdrop" onClick={closeChat} />
      <aside className="chat-drawer panel" role="dialog" aria-label="Discussions">
        <header className="chat-head">
          <h2>💬 Discussions</h2>
          <button className="icon-x" aria-label="Fermer" onClick={closeChat}>✕</button>
        </header>
        <nav className="chat-tabs">
          <button className={chat.tab === 'friends' ? 'on' : ''} onClick={() => setChatTab('friends')}>
            Amis{dmUnread > 0 && <span className="dot">{dmUnread}</span>}
          </button>
          <button className={chat.tab === 'clan' ? 'on' : ''} onClick={() => setChatTab('clan')}>
            Clan{clanUnread > 0 && <span className="dot">{clanUnread}</span>}
          </button>
        </nav>
        {!rulesSeen() ? <Rules onOk={() => { acceptRules(); force((n) => n + 1); }} />
          : chat.tab === 'friends' ? <FriendsSide /> : <ClanSide />}
      </aside>
    </div>,
    document.body,
  );
}

function Rules({ onOk }: { onOk: () => void }) {
  return (
    <div className="chat-rules">
      <h3>📜 Règles du chat</h3>
      <ul>
        <li>Reste poli et respecte les autres joueurs.</li>
        <li>Pas d&apos;insultes, de moqueries ni de harcèlement.</li>
        <li>Ne donne jamais ton numéro, ton adresse ou tes mots de passe.</li>
        <li>Les liens et les numéros de téléphone sont retirés automatiquement.</li>
        <li>Un problème ? Signale le message ou bloque le joueur.</li>
      </ul>
      <p className="muted">Les messages sont gardés 90 jours. Un message signalé peut être lu par l&apos;équipe de Blitzbah.</p>
      <button className="btn btn-gold" onClick={onOk}>J&apos;ai compris</button>
    </div>
  );
}

// ---------- Amis ----------
function FriendsSide() {
  const chat = useChat();
  const lobby = useLobby();
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [showBlocked, setShowBlocked] = useState(false);
  useEffect(() => {
    call<{ friends: Friend[] }>('/friends').then((r) => setFriends(r.friends)).catch(fail);
  }, [chat.overview?.blocked.length]);
  const rows = useMemo(() => {
    const byId = new Map((chat.overview?.dms ?? []).map((d) => [d.friendId, d]));
    return (friends ?? []).map((f) => ({ f, d: byId.get(f.id) }))
      .sort((a, b) => (b.d?.last.at ?? 0) - (a.d?.last.at ?? 0) || Number(lobby.online.includes(b.f.id)) - Number(lobby.online.includes(a.f.id)));
  }, [friends, chat.overview, lobby.online]);

  const current = chat.current && chat.current !== 'clan' ? friends?.find((f) => f.id === chat.current) : undefined;
  if (current) {
    return (
      <Conversation target={current.id} placeholder={t('Écris à {name}…', { name: current.name })}
        header={(
          <div className="conv-head">
            <button className="back" aria-label="Retour" onClick={() => setCurrent(null)}>←</button>
            <span className="av-wrap">{face(current, 32)}<i className={`dot-online ${lobby.online.includes(current.id) ? 'on' : ''}`} /></span>
            <b translate="no" className="clickable-name" title={t('Voir le profil')} onClick={() => openPlayer(current.id)}>{current.name}</b>
            <PlayerMenu id={current.id} name={current.name} />
          </div>
        )} />
    );
  }
  if (!friends) return <div className="spinner center" />;
  const blocked = chat.overview?.blocked ?? [];
  return (
    <div className="chat-scroll">
      {friends.length === 0 ? (
        <p className="muted chat-empty">Pas encore d&apos;amis. Ajoute-les dans Classement › Amis, puis discute avec eux ici.</p>
      ) : (
        <div className="thread-list">
          {rows.map(({ f, d }) => (
            <button key={f.id} className="thread" onClick={() => setCurrent(f.id)}>
              <span className="av-wrap">{face(f, 40)}<i className={`dot-online ${lobby.online.includes(f.id) ? 'on' : ''}`} /></span>
              <span className="thread-text">
                <b translate="no">{f.name}</b>
                <small translate={d ? 'no' : undefined} dir="auto">{d ? (d.last.mine ? t('Toi : {text}', { text: d.last.text }) : d.last.text) : t('Dis bonjour 👋')}</small>
              </span>
              <span className="thread-meta">
                {d && <small>{when(d.last.at)}</small>}
                {!!d?.unread && <span className="dot">{d.unread}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
      {blocked.length > 0 && (
        <div className="blocked">
          <button className="link" onClick={() => setShowBlocked((v) => !v)}>Joueurs bloqués ({blocked.length})</button>
          {showBlocked && blocked.map((b) => (
            <div key={b.id} className="blocked-row">
              <span translate="no">{b.name}</span>
              <button className="btn" onClick={() => unblockPlayer(b.id).catch(fail)}>Débloquer</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PlayerMenu({ id, name, messageId }: { id: string; name: string; messageId?: number }) {
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(false);
  return (
    <span className="menu-wrap">
      <button className="icon-x" aria-label="Options" onClick={() => setOpen((v) => !v)}>⋯</button>
      {open && (
        <span className="menu panel">
          <button onClick={() => { setOpen(false); setReport(true); }}>🚩 Signaler</button>
          <button onClick={() => { setOpen(false); if (confirm(t('Bloquer {name} ? Vous ne serez plus amis et il ne pourra plus t\u2019écrire.', { name }))) blockPlayer(id).catch(fail); }}>⛔ Bloquer</button>
        </span>
      )}
      {report && <ReportDialog id={id} name={name} messageId={messageId} onClose={() => setReport(false)} />}
    </span>
  );
}

const REASONS: [string, string][] = [['insultes', 'Insultes'], ['harcelement', 'Harcèlement'], ['arnaque', 'Arnaque ou lien douteux'], ['triche', 'Triche'], ['autre', 'Autre']];
export function ReportDialog({ id, name, messageId, excerpt, onClose }: { id: string; name: string; messageId?: number; excerpt?: string; onClose: () => void }) {
  const [reason, setReason] = useState('insultes');
  const [busy, setBusy] = useState(false);
  return createPortal(
    <div className="overlay chat-report" onClick={onClose}>
      <div className="dialog panel" onClick={(e) => e.stopPropagation()}>
        <h3>🚩 {t('Signaler {name}', { name })}</h3>
        <div className="reasons">
          {REASONS.map(([v, label]) => (
            <label key={v}><input type="radio" name="reason" checked={reason === v} onChange={() => setReason(v)} /> {label}</label>
          ))}
        </div>
        <div className="row">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-gold" disabled={busy} onClick={async () => {
            setBusy(true);
            try { await reportPlayer(id, reason, messageId, excerpt); onClose(); } catch (e) { fail(e); setBusy(false); }
          }}>Envoyer</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ---------- Une conversation ----------
function Conversation({ target, header, placeholder, showNames = false }: { target: Target; header?: React.ReactNode; placeholder: string; showNames?: boolean }) {
  const chat = useChat();
  const session = useSession();
  const conv = chat.conversations[target];
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [reportOf, setReportOf] = useState<Message | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const lastId = conv?.messages[conv.messages.length - 1]?.id;
  useEffect(() => { if (!conv) loadMessages(target); }, [target]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lastId]);

  const send = async () => {
    const v = text.trim();
    if (!v || busy) return;
    setBusy(true);
    try { await sendMessage(target, v); setText(''); } catch (e) { fail(e); }
    setBusy(false);
  };
  const me = session?.user.id;
  return (
    <div className="conv">
      {header}
      <div className="conv-lines" ref={box}>
        {conv?.more && <button className="link older" disabled={conv.loading} onClick={() => loadMessages(target, true)}>Messages plus anciens</button>}
        {!conv ? <div className="spinner center" /> : conv.messages.length === 0
          ? <p className="muted chat-empty">Aucun message pour l&apos;instant. Lance la discussion !</p>
          : conv.messages.map((m, i) => {
            const mine = m.from.id === me;
            const prev = conv.messages[i - 1];
            const grouped = prev && prev.from.id === m.from.id && m.at - prev.at < 120_000;
            return (
              <div key={m.id} className={`bubble-row ${mine ? 'mine' : ''} ${grouped ? 'grouped' : ''}`}>
                {!mine && showNames && <span className="bubble-av">{!grouped && face(m.from, 28)}</span>}
                <div className="bubble" translate="no">
                  {!mine && showNames && !grouped && <b className="bubble-name clickable-name" onClick={() => openPlayer(m.from.id)}>{m.from.name}</b>}
                  <span className="bubble-text" dir="auto">{m.text}</span>
                  <small>{when(m.at)}</small>
                </div>
                {!mine && <button className="flag" title={t('Signaler ce message')} onClick={() => setReportOf(m)}>🚩</button>}
              </div>
            );
          })}
        <div ref={end} />
      </div>
      <form className="conv-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea value={text} rows={1} maxLength={300} placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="btn btn-gold" disabled={busy || !text.trim()} aria-label="Envoyer">➤</button>
      </form>
      {reportOf && <ReportDialog id={reportOf.from.id} name={reportOf.from.name} messageId={reportOf.id} onClose={() => setReportOf(null)} />}
    </div>
  );
}

// ---------- Clan ----------
function ClanBadge({ clan, size = 44 }: { clan: Pick<Clan, 'emblem' | 'color'>; size?: number }) {
  return <span className="clan-badge" style={{ width: size, height: size, fontSize: size * 0.52, ['--clan' as string]: clan.color }}>{clan.emblem}</span>;
}

function ClanSide() {
  const { mine, loading } = useClan();
  useEffect(() => { loadClan(); }, []);
  if (!mine && loading) return <div className="spinner center" />;
  if (!mine?.clan) return <ClanBrowser />;
  return <ClanHome />;
}

function ClanHome() {
  const { mine } = useClan();
  const lobby = useLobby();
  const session = useSession();
  const [view, setView] = useState<'chat' | 'members' | 'settings' | 'invite'>('chat');
  const clan = mine!.clan!, chef = mine!.role === 'chef';
  const members = mine!.members ?? [];
  const online = members.filter((m) => m.online || lobby.online.includes(m.id)).length;
  return (
    <div className="clan-home">
      <div className="clan-card" style={{ ['--clan' as string]: clan.color }}>
        <ClanBadge clan={clan} />
        <span className="clan-title">
          <b translate="no">{clan.name} <em>[{clan.tag}]</em></b>
          <small>🏆 #{clan.rank} · ⭐ {clan.points} pts · 👥 {members.length}/{CLAN_MAX} · 🟢 {online}</small>
        </span>
      </div>
      <div className="clan-actions">
        <button className={view === 'chat' ? 'on' : ''} onClick={() => setView('chat')}>💬 Chat</button>
        <button className={view === 'members' ? 'on' : ''} onClick={() => setView('members')}>👥 Membres</button>
        <button className={view === 'invite' ? 'on' : ''} onClick={() => setView('invite')}>✉️ Inviter</button>
        {chef && <button className={view === 'settings' ? 'on' : ''} onClick={() => setView('settings')}>⚙️ Réglages</button>}
      </div>
      {view === 'chat' && <Conversation target="clan" placeholder={t('Écris au clan…')} showNames />}
      {view === 'invite' && (
        <div className="chat-scroll clan-invite">
          <p>Donne ce code à tes amis : ils le tapent dans Discussions › Clan › Rejoindre avec un code.</p>
          <div className="code" translate="no">{clan.code}</div>
          <button className="btn btn-gold" onClick={() => { navigator.clipboard?.writeText(clan.code ?? '').then(() => toast(t('Code copié !'), 'ok')).catch(() => {}); }}>📋 Copier le code</button>
          <p className="muted">{clan.open ? t('Ton clan est ouvert : tout le monde peut aussi le rejoindre depuis la recherche.') : t('Ton clan est sur invitation : il faut ce code pour entrer.')}</p>
        </div>
      )}
      {view === 'members' && (
        <div className="chat-scroll">
          <div className="thread-list">
            {members.map((m) => (
              <div key={m.id} className="thread member">
                <span className="av-wrap">{face(m, 36)}<i className={`dot-online ${m.online || lobby.online.includes(m.id) ? 'on' : ''}`} /></span>
                <span className="thread-text">
                  <b translate="no" className="clickable-name" onClick={() => openPlayer(m.id)}>{m.role === 'chef' && '👑 '}{m.name}</b>
                  <small>{m.elo} Elo · ⭐ {m.points} pts</small>
                </span>
                {chef && m.id !== session?.user.id && (
                  <span className="member-actions">
                    <button className="btn" onClick={() => { if (confirm(t('Nommer {name} chef du clan ? Tu deviendras simple membre.', { name: m.name }))) promoteMember(m.id).catch(fail); }}>👑</button>
                    <button className="btn" onClick={() => { if (confirm(t('Retirer {name} du clan ?', { name: m.name }))) kickMember(m.id).catch(fail); }}>✕</button>
                  </span>
                )}
              </div>
            ))}
          </div>
          <p className="muted clan-help">Points du clan : +3 par victoire classée en ligne, +1 par nulle classée, +1 par victoire classée contre l&apos;IA Confirmé ou plus (5 par jour).</p>
          <button className="btn danger" onClick={() => {
            const msg = chef && members.length > 1 ? t('Quitter le clan ? Le membre le plus ancien deviendra chef.') : members.length === 1 ? t('Quitter le clan ? Tu es le dernier membre : le clan sera supprimé.') : t('Quitter le clan ?');
            if (confirm(msg)) leaveClan().catch(fail);
          }}>Quitter le clan</button>
        </div>
      )}
      {view === 'settings' && chef && <ClanSettings clan={clan} onDone={() => setView('chat')} />}
    </div>
  );
}

function EmblemColor({ emblem, color, onEmblem, onColor }: { emblem: string; color: string; onEmblem: (e: string) => void; onColor: (c: string) => void }) {
  return (
    <>
      <span className="field-label">Emblème</span>
      <div className="emblems">{CLAN_EMBLEMS.map((e) => <button type="button" key={e} className={e === emblem ? 'on' : ''} onClick={() => onEmblem(e)}>{e}</button>)}</div>
      <span className="field-label">Couleur</span>
      <div className="colors">{CLAN_COLORS.map((c) => <button type="button" key={c} aria-label={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => onColor(c)} />)}</div>
    </>
  );
}

function ClanSettings({ clan, onDone }: { clan: Clan; onDone: () => void }) {
  const [emblem, setEmblem] = useState(clan.emblem);
  const [color, setColor] = useState(clan.color);
  const [description, setDescription] = useState(clan.description);
  const [open, setOpen] = useState(clan.open);
  const [busy, setBusy] = useState(false);
  return (
    <form className="chat-scroll clan-form" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true);
      try { await updateClan({ emblem, color, description, open }); toast(t('Clan mis à jour.'), 'ok'); onDone(); } catch (err) { fail(err); }
      setBusy(false);
    }}>
      <EmblemColor emblem={emblem} color={color} onEmblem={setEmblem} onColor={setColor} />
      <label className="field-label" htmlFor="clan-desc">Description</label>
      <textarea id="clan-desc" maxLength={140} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      <OpenToggle open={open} onChange={setOpen} />
      <div className="row">
        <button type="button" className="btn" onClick={() => updateClan({ newCode: true }).then(() => toast(t('Nouveau code créé.'), 'ok')).catch(fail)}>🔄 Nouveau code</button>
        <button className="btn btn-gold" disabled={busy}>Enregistrer</button>
      </div>
    </form>
  );
}

function OpenToggle({ open, onChange }: { open: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="open-toggle">
      <button type="button" className={open ? 'on' : ''} onClick={() => onChange(true)}>🔓 Ouvert à tous</button>
      <button type="button" className={!open ? 'on' : ''} onClick={() => onChange(false)}>🔒 Sur invitation</button>
    </div>
  );
}

function ClanBrowser() {
  const [q, setQ] = useState('');
  const [list, setList] = useState<Clan[] | null>(null);
  const [code, setCode] = useState('');
  const [create, setCreate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => { searchClans(q).then(setList).catch(fail); }, q ? 300 : 0);
    return () => clearTimeout(id);
  }, [q]);
  if (create) return <ClanCreate onBack={() => setCreate(false)} />;
  return (
    <div className="chat-scroll clan-browser">
      <div className="clan-intro">
        <p>Rejoins un clan pour discuter avec ses membres et gagner des points ensemble. Le classement des clans est dans Classement › Clans.</p>
        <button className="btn btn-gold" onClick={() => setCreate(true)}>➕ Créer un clan</button>
      </div>
      <form className="join-code" onSubmit={(e) => { e.preventDefault(); joinClan({ code }).then(() => toast(t('Bienvenue dans le clan !'), 'ok')).catch(fail); }}>
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder={t('Code d\u2019invitation')} translate="no" />
        <button className="btn" disabled={code.length < 6}>Rejoindre avec un code</button>
      </form>
      <input className="clan-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Chercher un clan (nom ou tag)')} />
      {!list ? <div className="spinner center" /> : list.length === 0 ? (
        <p className="muted chat-empty">{q ? t('Aucun clan trouvé.') : t('Aucun clan pour l\u2019instant. Crée le premier !')}</p>
      ) : (
        <div className="thread-list">
          {list.map((c) => (
            <div key={c.id} className="thread clan-row">
              <ClanBadge clan={c} size={38} />
              <span className="thread-text">
                <b translate="no">{c.name} <em>[{c.tag}]</em></b>
                <small>⭐ {c.points} pts · 👥 {c.members}/{CLAN_MAX}{c.description ? ' · ' : ''}<span translate="no">{c.description}</span></small>
              </span>
              {c.open
                ? <button className="btn btn-violet" disabled={c.members >= CLAN_MAX} onClick={() => joinClan({ id: c.id }).then(() => toast(t('Bienvenue dans le clan !'), 'ok')).catch(fail)}>{c.members >= CLAN_MAX ? t('Complet') : t('Rejoindre')}</button>
                : <span className="muted lock">🔒 Sur invitation</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ClanCreate({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [emblem, setEmblem] = useState(CLAN_EMBLEMS[0]);
  const [color, setColor] = useState(CLAN_COLORS[0]);
  const [description, setDescription] = useState('');
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  return (
    <form className="chat-scroll clan-form" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true);
      try { await createClan({ name, tag, emblem, color, description, open }); toast(t('Ton clan est créé !'), 'ok'); } catch (err) { fail(err); setBusy(false); }
    }}>
      <div className="conv-head"><button type="button" className="back" aria-label="Retour" onClick={onBack}>←</button><b>Créer un clan</b></div>
      <div className="clan-card preview" style={{ ['--clan' as string]: color }}>
        <ClanBadge clan={{ emblem, color }} />
        <span className="clan-title"><b translate="no">{name || t('Nom du clan')} <em>[{tag || 'TAG'}]</em></b><small>👥 1/{CLAN_MAX}</small></span>
      </div>
      <label className="field-label" htmlFor="clan-name">Nom (3 à 24 caractères)</label>
      <input id="clan-name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} required minLength={3} />
      <label className="field-label" htmlFor="clan-tag">Tag (2 à 5 lettres ou chiffres)</label>
      <input id="clan-tag" value={tag} maxLength={5} onChange={(e) => setTag(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} required minLength={2} translate="no" />
      <EmblemColor emblem={emblem} color={color} onEmblem={setEmblem} onColor={setColor} />
      <label className="field-label" htmlFor="clan-desc2">Description (facultatif)</label>
      <textarea id="clan-desc2" maxLength={140} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      <OpenToggle open={open} onChange={setOpen} />
      <button className="btn btn-gold" disabled={busy || name.trim().length < 3 || tag.length < 2}>Créer le clan</button>
    </form>
  );
}
