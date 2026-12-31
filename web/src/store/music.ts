// Musique : par défaut, le thème de Blitzbah dans les menus et, pendant les parties, la playlist « Match »
// (30 morceaux originaux qui suivent le moment de la partie). Seulement la musique faite pour Blitzbah.
// Les réglages restent dans le navigateur ; le joueur peut mettre l'une ou l'autre partout.
export type Mood = 'blitzbah' | 'match';
export type Scene = 'game' | 'menu';
// les moments d'une partie, chacun avec ses 5 morceaux
export type Moment = 'ouverture' | 'milieu' | 'tension' | 'avantage' | 'finale' | 'zeitnot';
export interface Track { id: string; mood: Mood; title: string; by: string; src: string; moment?: Moment }
export const MOMENTS: { id: Moment; label: string; icon: string }[] = [
  { id: 'ouverture', label: 'Ouverture', icon: '🌅' }, { id: 'milieu', label: 'Milieu de partie', icon: '♟️' },
  { id: 'tension', label: 'Tension', icon: '⚡' }, { id: 'avantage', label: 'Avantage', icon: '🔥' },
  { id: 'finale', label: 'Finale', icon: '👑' }, { id: 'zeitnot', label: 'Zeitnot', icon: '⏱️' },
];

// <match-tracks> écrit par tools/audio/match/to-ts.py : la musique originale de Blitzbah
const BLITZBAH_TRACKS: Track[] = [
  { id: 'blitzbah-theme', mood: 'blitzbah', title: "Blitzbah (thème)", by: 'Blitzbah', src: '/music/blitzbah-theme.mp3' },
  { id: 'ouverture-1', mood: 'match', moment: 'ouverture', title: "Premiers pas", by: 'Blitzbah', src: '/music/match/ouverture-1.mp3' },
  { id: 'ouverture-2', mood: 'match', moment: 'ouverture', title: "Aube sur l’échiquier", by: 'Blitzbah', src: '/music/match/ouverture-2.mp3' },
  { id: 'ouverture-3', mood: 'match', moment: 'ouverture', title: "Le pion avance", by: 'Blitzbah', src: '/music/match/ouverture-3.mp3' },
  { id: 'ouverture-4', mood: 'match', moment: 'ouverture', title: "Cavalier curieux", by: 'Blitzbah', src: '/music/match/ouverture-4.mp3' },
  { id: 'ouverture-5', mood: 'match', moment: 'ouverture', title: "Matin calme", by: 'Blitzbah', src: '/music/match/ouverture-5.mp3' },
  { id: 'milieu-1', mood: 'match', moment: 'milieu', title: "Plan de jeu", by: 'Blitzbah', src: '/music/match/milieu-1.mp3' },
  { id: 'milieu-2', mood: 'match', moment: 'milieu', title: "Le centre", by: 'Blitzbah', src: '/music/match/milieu-2.mp3' },
  { id: 'milieu-3', mood: 'match', moment: 'milieu', title: "Manœuvres", by: 'Blitzbah', src: '/music/match/milieu-3.mp3' },
  { id: 'milieu-4', mood: 'match', moment: 'milieu', title: "Fil tendu", by: 'Blitzbah', src: '/music/match/milieu-4.mp3' },
  { id: 'milieu-5', mood: 'match', moment: 'milieu', title: "Structure de pions", by: 'Blitzbah', src: '/music/match/milieu-5.mp3' },
  { id: 'tension-1', mood: 'match', moment: 'tension', title: "Échec !", by: 'Blitzbah', src: '/music/match/tension-1.mp3' },
  { id: 'tension-2', mood: 'match', moment: 'tension', title: "Clouage", by: 'Blitzbah', src: '/music/match/tension-2.mp3' },
  { id: 'tension-3', mood: 'match', moment: 'tension', title: "Sous pression", by: 'Blitzbah', src: '/music/match/tension-3.mp3' },
  { id: 'tension-4', mood: 'match', moment: 'tension', title: "Le roi en danger", by: 'Blitzbah', src: '/music/match/tension-4.mp3' },
  { id: 'tension-5', mood: 'match', moment: 'tension', title: "Fourchette", by: 'Blitzbah', src: '/music/match/tension-5.mp3' },
  { id: 'avantage-1', mood: 'match', moment: 'avantage', title: "Avantage", by: 'Blitzbah', src: '/music/match/avantage-1.mp3' },
  { id: 'avantage-2', mood: 'match', moment: 'avantage', title: "Le vent tourne", by: 'Blitzbah', src: '/music/match/avantage-2.mp3' },
  { id: 'avantage-3', mood: 'match', moment: 'avantage', title: "Attaque royale", by: 'Blitzbah', src: '/music/match/avantage-3.mp3' },
  { id: 'avantage-4', mood: 'match', moment: 'avantage', title: "Couronne", by: 'Blitzbah', src: '/music/match/avantage-4.mp3' },
  { id: 'avantage-5', mood: 'match', moment: 'avantage', title: "Élan", by: 'Blitzbah', src: '/music/match/avantage-5.mp3' },
  { id: 'finale-1', mood: 'match', moment: 'finale', title: "Finale", by: 'Blitzbah', src: '/music/match/finale-1.mp3' },
  { id: 'finale-2', mood: 'match', moment: 'finale', title: "Dernier pion", by: 'Blitzbah', src: '/music/match/finale-2.mp3' },
  { id: 'finale-3', mood: 'match', moment: 'finale', title: "Roi actif", by: 'Blitzbah', src: '/music/match/finale-3.mp3' },
  { id: 'finale-4', mood: 'match', moment: 'finale', title: "Opposition", by: 'Blitzbah', src: '/music/match/finale-4.mp3' },
  { id: 'finale-5', mood: 'match', moment: 'finale', title: "Promotion", by: 'Blitzbah', src: '/music/match/finale-5.mp3' },
  { id: 'zeitnot-1', mood: 'match', moment: 'zeitnot', title: "Zeitnot", by: 'Blitzbah', src: '/music/match/zeitnot-1.mp3' },
  { id: 'zeitnot-2', mood: 'match', moment: 'zeitnot', title: "Drapeau", by: 'Blitzbah', src: '/music/match/zeitnot-2.mp3' },
  { id: 'zeitnot-3', mood: 'match', moment: 'zeitnot', title: "Dernières secondes", by: 'Blitzbah', src: '/music/match/zeitnot-3.mp3' },
  { id: 'zeitnot-4', mood: 'match', moment: 'zeitnot', title: "Course contre la montre", by: 'Blitzbah', src: '/music/match/zeitnot-4.mp3' },
  { id: 'zeitnot-5', mood: 'match', moment: 'zeitnot', title: "Blitz", by: 'Blitzbah', src: '/music/match/zeitnot-5.mp3' },
];
// </match-tracks>

export const TRACKS: Track[] = [...BLITZBAH_TRACKS];
export const MOODS: { id: Mood; label: string; icon: string }[] = [
  { id: 'blitzbah', label: 'Blitzbah', icon: '♞' },
  { id: 'match', label: 'Match', icon: '⚔️' },
];

export interface MusicPrefs { on: boolean; volume: number; game: Mood; menu: Mood }
export const DEFAULT_PREFS: MusicPrefs = { on: true, volume: 0.25, game: 'match', menu: 'blitzbah' };
// nouvelle clé : tout le monde découvre la musique de Blitzbah (le volume et marche/arrêt sont repris de l'ancienne)
const KEY = 'shmd.music2';
const OLD_KEY = 'shmd.music';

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
  try {
    const now = localStorage.getItem(KEY);
    if (now) return parsePrefs(now);
    const old = parsePrefs(localStorage.getItem(OLD_KEY));
    return { ...DEFAULT_PREFS, on: old.on, volume: old.volume };
  } catch { return { ...DEFAULT_PREFS }; }
}
export function savePrefs(p: MusicPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* navigation privée : tant pis */ }
}

export const tracksOf = (mood: Mood) => TRACKS.filter((t) => t.mood === mood);
export const tracksOfMoment = (moment: Moment) => TRACKS.filter((t) => t.mood === 'match' && t.moment === moment);
// Morceau suivant de la même ambiance ; après le dernier, on revient au premier.
export function nextTrack(id: string, step = 1): Track {
  const now = TRACKS.find((t) => t.id === id) ?? TRACKS[0];
  // la playlist Match reste dans le même moment de la partie
  const list = now.moment ? tracksOfMoment(now.moment) : tracksOf(now.mood);
  return list[(list.indexOf(now) + step + list.length) % list.length];
}
