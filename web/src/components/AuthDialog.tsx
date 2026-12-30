import { useEffect, useRef, useState } from 'react';
import { GOOGLE_CLIENT_ID, login, loginWithGoogle, logout, register, rename, useSession } from '../store/auth';
import { useCosmetics } from '../store/shop';
import { Avatar } from './Avatar';
import { PasswordDialog } from './PasswordDialog';
import { AdminPanel } from './AdminPanel';
import { NameHint, useNameCheck } from './NameCheck';
import { useProfile } from '../store/profile';
import { ProfileDialog } from './ProfileDialog';
import { toast } from './Toast';
import './AuthDialog.css';
import { LogoBadge } from './LogoBadge';

// Bouton officiel « Continuer avec Google » (chargé seulement si l'identifiant est configuré)
declare global {
  interface Window { google?: any }   // eslint-disable-line @typescript-eslint/no-explicit-any
}
let gsiLoading: Promise<void> | null = null;
function loadGsi() {
  gsiLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Google indisponible'));
    document.head.appendChild(s);
  });
  return gsiLoading;
}

function GoogleButton({ onDone, onError }: { onDone: () => void; onError: (m: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef({ onDone, onError });
  cb.current = { onDone, onError };
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    loadGsi().then(() => {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (r: { credential: string }) =>
          loginWithGoogle(r.credential).then(() => cb.current.onDone()).catch((e: Error) => cb.current.onError(e.message)),
      });
      window.google.accounts.id.renderButton(ref.current, {
        theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'fr', width: 300,
      });
    }).catch(() => cb.current.onError('Impossible de charger la connexion Google.'));
  }, []);
  if (!GOOGLE_CLIENT_ID) {
    return <button className="btn google-soon" disabled title="Arrive bientôt">G&nbsp;&nbsp;Continuer avec Google · bientôt</button>;
  }
  return <div ref={ref} className="google-btn" />;
}

export function AuthDialog({ onClose, initialMode = 'login' }: { onClose: () => void; initialMode?: 'login' | 'register' }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nameState = useNameCheck(mode === 'register' ? name : '');
  const nameBad = mode === 'register' && nameState.status === 'bad';

  const done = () => { toast(mode === 'register' ? 'Compte créé, bienvenue !' : 'Connecté !', 'ok'); onClose(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'register' && password.length < 8) { setError('Le mot de passe doit faire au moins 8 caractères.'); return; }
    if (nameState.status === 'bad' && mode === 'register') { setError(nameState.error); return; }
    setBusy(true);
    try {
      if (mode === 'register') await register(email, name, password);
      else await login(email, password);
      done();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <form className="dialog auth-dialog panel" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <LogoBadge className="auth-crest" />
        <h2>{mode === 'login' ? 'Se connecter' : 'Créer un compte'}</h2>
        <div className="auth-switch">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setError(''); }}>Connexion</button>
          <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setError(''); }}>Inscription</button>
        </div>

        <GoogleButton onDone={done} onError={setError} />
        <div className="auth-or"><span>ou avec ton email</span></div>

        {mode === 'register' && (
          <label>Pseudo <small className="muted">(unique, visible par les autres joueurs)</small>
            <input autoComplete="nickname" required minLength={3} maxLength={20} value={name}
                   className={nameState.status === 'ok' ? 'ok' : nameBad ? 'bad' : ''} onChange={(e) => setName(e.target.value)} />
            <NameHint state={nameState} onPick={setName} />
          </label>
        )}
        <label>Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>Mot de passe
          <span className="pw">
            <input type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                   required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label="Afficher le mot de passe">{show ? '🙈' : '👁'}</button>
          </span>
        </label>
        {mode === 'register' && <small className="muted">8 caractères minimum. Tes jetons et tes achats d&apos;invité sont gardés, et tu reçois <b>2 000 🪙 + 200 💎</b> en bonus de bienvenue.</small>}
        {mode === 'register' && <small className="muted">Tout le monde commence à 800 Elo : ta première partie classée te place au bon niveau.</small>}
        {error && <p className="auth-error">{error}</p>}

        <button className="btn btn-gold auth-submit" disabled={busy || nameBad}>
          {busy ? '…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
        </button>
        <button type="button" className="auth-later" onClick={onClose}>Plus tard, je joue en invité</button>
      </form>
    </div>
  );
}

// Menu du joueur connecté
export function ProfileMenu({ onClose }: { onClose: () => void }) {
  const session = useSession();
  const look = useCosmetics();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(session?.user.name ?? '');
  const [error, setError] = useState('');
  const [details, setDetails] = useState(false);
  const [password, setPassword] = useState(false);
  const [admin, setAdmin] = useState(false);
  const renameState = useNameCheck(editing ? name : '', session?.user.name);
  const profileBeaten = useProfile().beaten?.length;
  if (!session) return null;
  if (admin) return <AdminPanel onClose={onClose} />;
  if (details) return <ProfileDialog onClose={onClose} />;
  if (password) return <PasswordDialog onClose={onClose} />;
  const saveName = async () => {
    setError('');
    try { await rename(name); setEditing(false); toast('Pseudo modifié', 'ok'); } catch (e) { setError((e as Error).message); }
  };
  return (
    <>
      <div className="menu-backdrop" onClick={onClose} />
      <div className="profile-menu panel">
        <div className="pm-head">
          <Avatar emoji={look.avatar} frame={look.frame} size={56} />
          <div>
            {editing ? (
              <span className="pm-edit-wrap">
                <span className="pm-edit">
                  <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} autoFocus />
                  <button className="btn btn-gold" onClick={saveName} disabled={renameState.status === 'bad'}>OK</button>
                </span>
                <NameHint state={renameState} onPick={setName} />
              </span>
            ) : (
              <b>{session.user.name} <button className="pm-pen" onClick={() => setEditing(true)} aria-label="Modifier le pseudo">✎</button></b>
            )}
            <small className="muted">{session.user.email ?? 'Compte Google'}</small>
            <span className="pm-badges">
              <span title="Elo contre l'IA">🤖 {session.user.aiElo ?? 800}</span>
              <span title="Elo en ligne">🌐 {session.user.elo}</span>
              <span title="Défi des 7 IA" className={(profileBeaten ?? 0) === 7 ? 'full' : ''}>🏅 {profileBeaten ?? 0}/7</span>
            </span>
          </div>
        </div>
        {error && <p className="auth-error">{error}</p>}
        <p className="pm-note muted">Ta progression est sauvegardée sur ton compte.</p>
        <button className="btn btn-violet" onClick={() => setDetails(true)}>👤 Mon profil</button>
        {session.user.admin && <button className="btn" onClick={() => setAdmin(true)}>🛡️ Admin : qui est connecté</button>}
        {session.user.password && <button className="btn" onClick={() => setPassword(true)}>🔒 Changer le mot de passe</button>}
        <button className="btn" onClick={async () => { await logout(); onClose(); toast('Déconnecté'); }}>Se déconnecter</button>
      </div>
    </>
  );
}
