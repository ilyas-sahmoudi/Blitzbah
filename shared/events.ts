import type { Stat } from './economy';

// ---------- Événements ----------
// Des événements limités dans le temps : des objectifs comptés seulement pendant l'événement,
// des récompenses à réclamer (vérifiées par le serveur), et parfois un objet qu'on ne gagne que là.
// Les dates sont en UTC : le serveur et l'appli décident pareil.

export interface EventGoal {
  id: string;
  stat: Stat;
  goal: number;
  text: string;
  coins?: number;
  gems?: number;
}
export interface GameEvent {
  id: string;
  name: string;
  desc: string;
  icon: string;
  scene: 'newyear' | 'weekend' | 'puzzle' | 'kings';
  start: number;           // début (ms UTC)
  end: number;             // fin (ms UTC, exclue)
  goals: EventGoal[];
  final?: { item: string; text: string };   // objet donné quand tous les objectifs sont réclamés
  coinBoost?: number;      // jetons des parties contre l'IA multipliés pendant l'événement
}

const DAY = 86400000;
const utc = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);

// Événements à dates fixes
const FIXED: GameEvent[] = [
  {
    id: 'nouvel-an-2027', name: 'Nouvel An 2027', icon: '🎆', scene: 'newyear',
    desc: 'Fête la nouvelle année : termine les objectifs pour gagner le cadre « Feu d\u2019artifice », qu\u2019on ne trouve nulle part ailleurs.',
    start: utc(2026, 12, 28), end: utc(2027, 1, 11),
    goals: [
      { id: 'jouer', stat: 'games', goal: 5, text: 'Joue 5 parties', coins: 300 },
      { id: 'ia', stat: 'aiWins', goal: 3, text: 'Gagne 3 parties contre l\u2019IA', gems: 20 },
      { id: 'puzzles', stat: 'puzzles', goal: 5, text: 'Résous 5 puzzles', coins: 500 },
      { id: 'coups', stat: 'moves', goal: 150, text: 'Joue 150 coups', coins: 400 },
      { id: 'en-ligne', stat: 'onlineGames', goal: 1, text: 'Joue une partie en ligne', gems: 30 },
    ],
    final: { item: 'frame-feux', text: 'Cadre « Feu d\u2019artifice »' },
  },
  {
    id: 'defi-des-rois-2027', name: 'Le défi des rois', icon: '👑', scene: 'kings',
    desc: 'Un mois pour prouver ta force : bats les IA les plus dures et remporte la couronne d\u2019or.',
    start: utc(2027, 1, 11), end: utc(2027, 2, 8),
    goals: [
      { id: 'victoires', stat: 'aiWins', goal: 10, text: 'Gagne 10 parties contre l\u2019IA', coins: 800 },
      { id: 'dures', stat: 'hardWins', goal: 2, text: 'Bats 2 fois l\u2019IA Difficile ou Expert', gems: 40 },
      { id: 'puzzles', stat: 'puzzles', goal: 15, text: 'Résous 15 puzzles', coins: 600 },
      { id: 'en-ligne', stat: 'onlineWins', goal: 3, text: 'Gagne 3 parties en ligne', gems: 40 },
    ],
    final: { item: 'pieces-couronne', text: 'Pièces « Couronne d\u2019or »' },
  },
];

// Événements qui reviennent chaque semaine (calculés à partir de la date)
function weekly(now: number): GameEvent[] {
  const d = new Date(now);
  const day = d.getUTCDay();                       // 0 dimanche … 6 samedi
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const out: GameEvent[] = [];
  // Week-end double jetons : du samedi 0 h au lundi 0 h ; sinon, le prochain week-end
  const satOffset = day === 0 ? -1 : 6 - day;
  const sat = midnight + satOffset * DAY;
  out.push({
    id: `weekend-${new Date(sat).toISOString().slice(0, 10)}`, name: 'Week-end double jetons', icon: '⚡', scene: 'weekend',
    desc: 'Tout le week-end, les parties contre l\u2019IA rapportent deux fois plus de jetons.',
    start: sat, end: sat + 2 * DAY, goals: [
      { id: 'victoires', stat: 'aiWins', goal: 3, text: 'Gagne 3 parties contre l\u2019IA', coins: 250 },
    ], coinBoost: 2,
  });
  // Mercredi des puzzles : toute la journée du mercredi (ou le prochain)
  const wedOffset = (3 - day + 7) % 7;
  const wed = midnight + wedOffset * DAY;
  out.push({
    id: `puzzles-${new Date(wed).toISOString().slice(0, 10)}`, name: 'Mercredi des puzzles', icon: '🧩', scene: 'puzzle',
    desc: 'Chaque mercredi, une série de puzzles à résoudre pour des gemmes en plus.',
    start: wed, end: wed + DAY, goals: [
      { id: 'trois', stat: 'puzzles', goal: 3, text: 'Résous 3 puzzles', gems: 5 },
      { id: 'dix', stat: 'puzzles', goal: 10, text: 'Résous 10 puzzles', gems: 15 },
    ],
  });
  return out;
}

// Tous les événements utiles maintenant : en cours, ou qui commencent dans moins de 7 jours
export function eventsAt(now = Date.now()): GameEvent[] {
  return [...FIXED, ...weekly(now)]
    .filter((e) => e.end > now && e.start < now + 7 * DAY)
    .sort((a, b) => Number(isLive(b, now)) - Number(isLive(a, now)) || a.start - b.start);
}
export const isLive = (e: GameEvent, now = Date.now()) => e.start <= now && now < e.end;
export const liveEvents = (now = Date.now()) => eventsAt(now).filter((e) => isLive(e, now));
// un événement fini reste réclamable 2 jours, pour ne pas perdre une récompense gagnée à minuit
export function findEvent(id: string, now = Date.now()): GameEvent | undefined {
  return [...FIXED, ...weekly(now), ...weekly(now - 3 * DAY)].find((e) => e.id === id && e.start <= now && now < e.end + 2 * DAY);
}
// multiplicateur des jetons gagnés contre l'IA
export function coinBoost(now = Date.now()) {
  return liveEvents(now).reduce((m, e) => Math.max(m, e.coinBoost ?? 1), 1);
}
// objets qu'on ne gagne qu'en finissant un événement
export const EVENT_ITEMS = FIXED.map((e) => e.final?.item).filter(Boolean) as string[];
