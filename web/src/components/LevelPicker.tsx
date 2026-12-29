import { useState } from 'react';
import { START_LEVELS } from '../../../shared/elo';
import { chooseLevel } from '../store/auth';
import { toast } from './Toast';
import './LevelPicker.css';

// Choix du niveau : il donne l'Elo de départ.
export function LevelPicker({ value, onChange }: { value: number | null; onChange: (elo: number) => void }) {
  return (
    <div className="level-picker" role="radiogroup" aria-label="Ton niveau">
      {START_LEVELS.map((l) => (
        <button key={l.elo} type="button" role="radio" aria-checked={value === l.elo} className={value === l.elo ? 'on' : ''}
                onClick={() => onChange(l.elo)}>
          <b>{l.name}</b><small>{l.text}</small><span>{l.elo} Elo</span>
        </button>
      ))}
    </div>
  );
}

// Pour un compte sans niveau (connexion Google, ancien compte) et sans partie classée.
export function LevelDialog({ onClose }: { onClose: () => void }) {
  const [level, setLevel] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!level) return;
    setBusy(true);
    try { await chooseLevel(level); toast(`Ton Elo de départ : ${level}`, 'ok'); onClose(); }
    catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog panel" onClick={(e) => e.stopPropagation()}>
        <h2>Quel est ton niveau ?</h2>
        <p className="muted">Il donne ton Elo de départ. Ensuite, il monte ou descend avec tes parties classées.</p>
        <LevelPicker value={level} onChange={setLevel} />
        <div className="dialog-buttons">
          <button className="btn" onClick={onClose}>Plus tard</button>
          <button className="btn btn-gold" disabled={!level || busy} onClick={save}>Valider</button>
        </div>
      </div>
    </div>
  );
}
