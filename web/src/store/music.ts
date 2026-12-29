// Musique : l'ambiance Focus par défaut (3 morceaux originaux et Clair de lune), une ambiance « sigma » et une playlist classique.
// Les réglages restent dans le navigateur ; le joueur peut choisir l'autre ambiance partout.
export type Mood = 'focus' | 'sigma' | 'classique';
export type Scene = 'game' | 'menu';
export interface Track { id: string; mood: Mood; title: string; by: string; src: string }

const classic = (id: string, title: string, by: string): Track => ({ id, mood: 'classique', title, by, src: `/music/${id}.mp3` });
export const TRACKS: Track[] = [
  { id: 'nuit-profonde', mood: 'focus', title: 'Nuit profonde', by: 'SHMD Chess', src: '/music/nuit-profonde.mp3' },
  { id: 'abysse', mood: 'focus', title: 'Abysse', by: 'SHMD Chess', src: '/music/abysse.mp3' },
  { id: 'brume', mood: 'focus', title: 'Brume', by: 'SHMD Chess', src: '/music/brume.mp3' },
  { id: 'clair-de-lune-focus', mood: 'focus', title: 'Clair de lune (SHMD Focus)', by: 'SHMD Chess, d\u2019après Debussy', src: '/music/clair-de-lune-focus.mp3' },
  { id: 'sigma', mood: 'sigma', title: 'Sigma', by: 'SHMD Chess', src: '/music/sigma.mp3' },
  classic('clair-de-lune-beethoven', 'Sonate au clair de lune', 'Beethoven'),
  classic('fur-elise', 'Für Elise', 'Beethoven'),
  classic('pathetique-2', 'Sonate Pathétique, adagio', 'Beethoven'),
  classic('prelude-bach', 'Prélude en do majeur', 'Bach'),
  classic('sonate-20', 'Sonate n° 20, menuet', 'Beethoven'),
  classic('gymnopedie-1', 'Gymnopédie n° 1', 'Satie'),
  classic('sonate-17', 'Sonate n° 17, adagio', 'Beethoven'),
  classic('prelude-goutte', 'Prélude « La goutte d\u2019eau »', 'Chopin'),
  classic('pathetique-3', 'Sonate Pathétique, rondo', 'Beethoven'),
  classic('sonate-11', 'Sonate n° 11, thème', 'Mozart'),
  classic('clair-de-lune-debussy', 'Clair de lune', 'Debussy'),
  classic('prelude-4', 'Prélude en mi mineur', 'Chopin'),
  classic('arabesque-1', 'Première arabesque', 'Debussy'),
];
export const MOODS: { id: Mood; label: string; icon: string }[] = [
  { id: 'focus', label: 'Focus', icon: '🧠' },
  { id: 'sigma', label: 'Sigma', icon: '🌑' },
  { id: 'classique', label: 'Classique', icon: '🎼' },
];

export interface MusicPrefs { on: boolean; volume: number; game: Mood; menu: Mood }
export const DEFAULT_PREFS: MusicPrefs = { on: true, volume: 0.25, game: 'focus', menu: 'focus' };
const KEY = 'shmd.music';

// Lecture tolérante : une valeur abîmée ou ancienne redonne les réglages par défaut.
export function parsePrefs(text: string | null): MusicPrefs {
  try {
    const p = JSON.parse(text ?? 'null');
    if (!p || typeof p !== 'object') return { ...DEFAULT_PREFS };
    const volume = typeof p.volume === 'number' ? p.volume : NaN;
    const mood = (v: unknown, d: Mood) => (MOODS.some((m) => m.id === v) ? (v as Mood) : d);
    return {
      on: typeof p.on === 'boolean' ? p.on : DEFAULT_PREFS.on,
      volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULT_PREFS.volume,
      game: mood(p.game, DEFAULT_PREFS.game),
      menu: mood(p.menu, DEFAULT_PREFS.menu),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function loadPrefs(): MusicPrefs {
  try { return parsePrefs(localStorage.getItem(KEY)); } catch { return { ...DEFAULT_PREFS }; }
}
export function savePrefs(p: MusicPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* navigation privée : tant pis */ }
}

export const tracksOf = (mood: Mood) => TRACKS.filter((t) => t.mood === mood);
// Morceau suivant de la même ambiance ; après le dernier, on revient au premier.
export function nextTrack(id: string, step = 1): Track {
  const now = TRACKS.find((t) => t.id === id) ?? TRACKS[0];
  const list = tracksOf(now.mood);
  return list[(list.indexOf(now) + step + list.length) % list.length];
}
