import { useState } from 'react';
import { saveDetails, useSession, type Details } from '../store/auth';
import { toast } from './Toast';

const EMPTY: Details = { firstName: '', gender: '', birthday: '', country: '', city: '', phone: '', contactOk: false, bio: '' };

// « Mon profil » : informations facultatives, pour mieux connaître les joueurs et pouvoir les contacter.
export function ProfileDialog({ onClose }: { onClose: () => void }) {
  const session = useSession();
  const [d, setD] = useState<Details>({ ...EMPTY, ...(session?.user.details ?? {}) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!session) return null;
  const set = <K extends keyof Details>(k: K, v: Details[K]) => setD((x) => ({ ...x, [k]: v }));
  const u = session.user;
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true);
    try { await saveDetails(d); toast('Profil enregistré', 'ok'); onClose(); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="overlay" onClick={onClose}>
      <form className="dialog panel auth-dialog profile-form" onClick={(e) => e.stopPropagation()} onSubmit={save}>
        <h2>Mon profil</h2>
        <div className="pf-stats">
          <span><b>{u.aiElo ?? 800}</b> Elo IA</span><span><b>{u.elo}</b> Elo en ligne</span>
          <span><b>{(u.aiGames ?? 0) + u.games}</b> parties</span><span><b>{(u.aiWins ?? 0) + u.wins}</b> victoires</span>
        </div>
        <p className="muted pf-note">Tout est facultatif. Seuls ton pseudo, ton avatar et tes statistiques sont visibles par les autres joueurs.</p>
        <div className="pf-grid">
          <label>Prénom<input value={d.firstName} maxLength={40} onChange={(e) => set('firstName', e.target.value)} /></label>
          <label>Sexe
            <select value={d.gender} onChange={(e) => set('gender', e.target.value as Details['gender'])}>
              <option value="">—</option><option value="f">Femme</option><option value="m">Homme</option><option value="x">Je préfère ne pas dire</option>
            </select>
          </label>
          <label>Date de naissance<input type="date" value={d.birthday} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set('birthday', e.target.value)} /></label>
          <label>Pays<input value={d.country} maxLength={40} placeholder="Maroc" onChange={(e) => set('country', e.target.value)} /></label>
          <label>Ville<input value={d.city} maxLength={40} onChange={(e) => set('city', e.target.value)} /></label>
          <label>Téléphone / WhatsApp<input type="tel" value={d.phone} maxLength={20} placeholder="+212 6…" onChange={(e) => set('phone', e.target.value)} /></label>
        </div>
        <label>Bio<input value={d.bio} maxLength={160} placeholder="Ton ouverture préférée, ton club…" onChange={(e) => set('bio', e.target.value)} /></label>
        <label className="gate-check">
          <input type="checkbox" checked={d.contactOk} onChange={(e) => set('contactOk', e.target.checked)} />
          <span>J&apos;accepte d&apos;être contacté(e) par email ou WhatsApp pour les nouveautés de SHMD Chess (désactivable à tout moment).</span>
        </label>
        {error && <p className="auth-error">{error}</p>}
        <div className="dialog-buttons">
          <button type="button" className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-gold" disabled={busy}>Enregistrer</button>
        </div>
      </form>
    </div>
  );
}
