import { chooseMood, setMusicVolume, skipTrack, toggleMusic, useMusic } from '../game/musicEngine';
import { MOMENTS, MOODS, tracksOf } from '../store/music';
import './MusicPlayer.css';

// Commandes de la musique : lecture, ambiance, morceau suivant et volume.
export function MusicPlayer() {
  const { prefs, track, status, moment } = useMusic();
  const mo = track?.mood === 'match' ? MOMENTS.find((m) => m.id === moment) : undefined;
  const many = !!track && tracksOf(track.mood).length > 1;
  return (
    <div className={`music panel ${status}`}>
      <button className="music-play" onClick={toggleMusic} disabled={status === 'missing'}
              aria-label={status === 'playing' ? 'Mettre la musique en pause' : 'Lancer la musique'}>
        {status === 'playing' ? '⏸' : '▶'}
      </button>
      <div className="music-body">
        <div className="music-tracks">
          {MOODS.map((m) => (
            <button key={m.id} className={`music-track ${m.id === track?.mood ? 'on' : ''}`} onClick={() => chooseMood(m.id)}>
              {m.icon} {m.label}
            </button>
          ))}
        </div>
        {mo && <small className="music-moment" title="La playlist Match suit le moment de la partie">{mo.icon} {mo.label}</small>}
        {track && (
          <div className="music-now">
            {many && <button onClick={() => skipTrack(-1)} aria-label="Morceau précédent">⏮</button>}
            <span title={`${track.title}, ${track.by}`}><b>{track.title}</b> · {track.by}</span>
            {many && <button onClick={() => skipTrack(1)} aria-label="Morceau suivant">⏭</button>}
          </div>
        )}
        {status === 'missing' ? (
          <small className="music-note">Musique indisponible pour le moment.</small>
        ) : (
          <label className="music-volume" title="Volume">
            <span aria-hidden>{prefs.volume === 0 ? '🔇' : '🔊'}</span>
            <input type="range" min={0} max={1} step={0.05} value={prefs.volume} aria-label="Volume de la musique"
                   onChange={(e) => setMusicVolume(Number(e.target.value))} />
          </label>
        )}
      </div>
    </div>
  );
}

// Petit panneau ouvert depuis la barre du haut.
export function MusicPanel({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div className="menu-backdrop" onClick={onClose} />
      <div className="profile-menu panel music-panel">
        <b>Musique</b>
        <MusicPlayer />
        <a className="music-credits" href="/music/LISEZMOI.txt" target="_blank" rel="noreferrer">Crédits des musiques</a>
      </div>
    </>
  );
}
