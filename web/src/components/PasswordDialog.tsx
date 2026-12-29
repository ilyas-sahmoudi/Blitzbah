import { useState } from 'react';
import { changePassword } from '../store/auth';
import { toast } from './Toast';

// « Changer le mot de passe » : l'ancien, puis deux fois le nouveau.
// Le serveur déconnecte les autres appareils ; celui-ci reste connecté.
export function PasswordDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (next.length < 8) { setError('Le nouveau mot de passe doit faire au moins 8 caractères.'); return; }
    if (next !== again) { setError('Les deux nouveaux mots de passe ne sont pas identiques.'); return; }
    if (next === current) { setError('Le nouveau mot de passe doit être différent de l\u2019ancien.'); return; }
    setBusy(true);
    try {
      const others = await changePassword(current, next);
      toast(others > 0 ? `Mot de passe changé. ${others} autre${others > 1 ? 's' : ''} appareil${others > 1 ? 's' : ''} déconnecté${others > 1 ? 's' : ''}.` : 'Mot de passe changé.', 'ok');
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, value: string, set: (v: string) => void, auto: string) => (
    <label>{label}
      <span className="pw">
        <input type={show ? 'text' : 'password'} autoComplete={auto} required value={value} onChange={(e) => set(e.target.value)} />
      </span>
    </label>
  );

  return (
    <div className="overlay" onClick={onClose}>
      <form className="dialog auth-dialog panel" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>Changer le mot de passe</h2>
        {field('Mot de passe actuel', current, setCurrent, 'current-password')}
        {field('Nouveau mot de passe', next, setNext, 'new-password')}
        {field('Confirme le nouveau mot de passe', again, setAgain, 'new-password')}
        <label className="gate-check pw-show">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          <span>Afficher les mots de passe</span>
        </label>
        <small className="muted">8 caractères minimum. Tes autres appareils seront déconnectés.</small>
        {error && <p className="auth-error">{error}</p>}
        <div className="dialog-buttons">
          <button type="button" className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-gold" disabled={busy}>{busy ? '…' : 'Changer'}</button>
        </div>
      </form>
    </div>
  );
}
