// Règles de l'économie du jeu : jetons, gemmes, XP, achats, missions, trophées.
// Le même code tourne dans le navigateur (invité) et sur le serveur (compte), où il fait foi.
import { DEFAULT_EQUIPPED, ITEMS, findItem, priceOf, type Rarity } from './catalog';
import { coinBoost, findEvent, liveEvents } from './events';

export type Stat = 'games' | 'wins' | 'aiWins' | 'hardWins' | 'onlineGames' | 'onlineWins' | 'puzzles' | 'rushBest' | 'moves' | 'aiLevels';
type Counts = Partial<Record<Stat, number>>;

export interface Progress {
  total: Counts;
  day: string; daily: Counts & { aiRewards?: number; rushPuzzles?: number };
  week: string; weekly: Counts;
  claimed: string[];
  rush?: { start: number; count: number };
  ev?: Record<string, Counts>;      // compteurs de chaque événement, seulement pendant l'événement
}

export interface Wallet {
  coins: number; gems: number; xp: number;
  owned: string[];
  equipped: Record<string, string>;
  progress?: Progress;
  solved?: string[];
  myPuzzles?: { id: string; mate: number; moves: string[]; solution: string[]; own?: boolean }[];
  gift?: { last: string; streak: number };     // cadeau du jour : dernier jour récupéré et série (1 à 7)
  welcome?: string;                            // bonus de bienvenue du compte déjà donné (date)
  allGift?: string;                            // cadeau pour tous (10 000 🪙 + 2 000 💎) déjà donné (date)
  beaten?: number[];                           // Défi des 7 IA : niveaux battus (victoire prouvée, sans aide)
  spin?: { last: string };                     // roue : jour du dernier tour gratuit
}

export interface Mission { id: string; text: string; stat: Stat; goal: number; coins: number; gems?: number; xp: number }
export interface Trophy { id: string; icon: string; name: string; text: string; stat: Stat; goal: number; gems: number }

const DAILY_POOL: Mission[] = [
  { id: 'd-play3', text: 'Joue 3 parties', stat: 'games', goal: 3, coins: 40, xp: 30 },
  { id: 'd-win1', text: 'Gagne 1 partie', stat: 'wins', goal: 1, coins: 30, xp: 25 },
  { id: 'd-ai2', text: 'Bats l\u2019IA 2 fois', stat: 'aiWins', goal: 2, coins: 50, xp: 35 },
  { id: 'd-puz3', text: 'Résous 3 puzzles', stat: 'puzzles', goal: 3, coins: 40, xp: 30 },
  { id: 'd-puz5', text: 'Résous 5 puzzles', stat: 'puzzles', goal: 5, coins: 60, xp: 40 },
  { id: 'd-moves', text: 'Joue 60 coups', stat: 'moves', goal: 60, coins: 30, xp: 20 },
  { id: 'd-online', text: 'Joue 1 partie en ligne', stat: 'onlineGames', goal: 1, coins: 50, xp: 40 },
];
export const WEEKLY: Mission[] = [
  { id: 'w-win10', text: 'Gagne 10 parties', stat: 'wins', goal: 10, coins: 250, gems: 2, xp: 150 },
  { id: 'w-puz25', text: 'Résous 25 puzzles', stat: 'puzzles', goal: 25, coins: 200, gems: 2, xp: 150 },
  { id: 'w-online5', text: 'Joue 5 parties en ligne', stat: 'onlineGames', goal: 5, coins: 200, gems: 3, xp: 150 },
];
export const TROPHIES: Trophy[] = [
  { id: 't-first', icon: '🥇', name: 'Premier pas', text: 'Gagne ta première partie', stat: 'wins', goal: 1, gems: 1 },
  { id: 't-hard', icon: '🧠', name: 'Plus fort que la machine', text: 'Bats l\u2019IA au niveau Difficile ou Expert', stat: 'hardWins', goal: 1, gems: 3 },
  { id: 't-win25', icon: '⚔️', name: 'Guerrier', text: 'Gagne 25 parties', stat: 'wins', goal: 25, gems: 3 },
  { id: 't-win100', icon: '👑', name: 'Légende', text: 'Gagne 100 parties', stat: 'wins', goal: 100, gems: 10 },
  { id: 't-online', icon: '🌐', name: 'Connecté', text: 'Joue ta première partie en ligne', stat: 'onlineGames', goal: 1, gems: 1 },
  { id: 't-online10', icon: '🔥', name: 'Compétiteur', text: 'Gagne 10 parties en ligne', stat: 'onlineWins', goal: 10, gems: 5 },
  { id: 't-puz10', icon: '🧩', name: 'Curieux', text: 'Résous 10 puzzles', stat: 'puzzles', goal: 10, gems: 1 },
  { id: 't-puz100', icon: '💡', name: 'Tacticien', text: 'Résous 100 puzzles', stat: 'puzzles', goal: 100, gems: 5 },
  { id: 't-rush', icon: '⚡', name: 'Éclair', text: 'Fais 15 au Puzzle Rush', stat: 'rushBest', goal: 15, gems: 3 },
  { id: 't-ia4', icon: '🏅', name: 'Chasseur d\u2019IA', text: 'Bats 4 niveaux différents de l\u2019IA (Défi des 7 IA)', stat: 'aiLevels', goal: 4, gems: 5 },
  { id: 't-ia7', icon: '🏆', name: 'Maître des 7 IA', text: 'Bats les 7 niveaux de l\u2019IA', stat: 'aiLevels', goal: 7, gems: 25 },
];
export const AI_LEVEL_COUNT = 7;

// ---------- Récompenses ----------
// Jetons gagnés contre l'IA, du niveau Débutant (0) à Expert (6)
export const AI_COINS = [5, 10, 15, 25, 40, 60, 100];
export function aiReward(level: number, win: boolean | null, helped: boolean) {
  let coins = win ? AI_COINS[level] : win === null ? Math.floor(AI_COINS[level] / 3) : 0;
  if (helped) coins = Math.floor(coins / 2);
  return { coins, xp: win ? 20 + level * 5 : win === null ? 10 : 5 };
}
export function onlineReward(rated: boolean, win: boolean | null) {
  if (rated) return win ? { coins: 30, xp: 40 } : win === null ? { coins: 10, xp: 15 } : { coins: 0, xp: 10 };
  return win ? { coins: 10, xp: 15 } : win === null ? { coins: 5, xp: 8 } : { coins: 0, xp: 5 };
}
export const PUZZLE_COINS: Record<number, number> = { 1: 5, 2: 10, 3: 15 };
export const DAILY_PUZZLE = { coins: 30, gems: 1 };
// Bonus de bienvenue : donné une seule fois à chaque compte (nouveau ou ancien), à la connexion
export const WELCOME_BONUS = { coins: 2000, gems: 200 };
// Cadeau pour tous les joueurs (comptes anciens et nouveaux, et invités), une seule fois
export const GIFT_FOR_ALL = { coins: 10000, gems: 2000 };
// Cadeau du jour : une série de 7 jours, qui repart au jour 1 si on manque un jour (minuit, heure du Maroc / UTC).
export const DAILY_GIFTS: { coins: number; gems: number }[] = [
  { coins: 50, gems: 0 }, { coins: 75, gems: 0 }, { coins: 100, gems: 0 }, { coins: 0, gems: 1 },
  { coins: 150, gems: 0 }, { coins: 200, gems: 0 }, { coins: 300, gems: 3 },
];
export const RUSH_TIME = 180;
const MAX_AI_REWARDS = 30;        // parties contre l'IA récompensées par jour
const MAX_RUSH_PUZZLES = 300;     // puzzles de rush comptés par jour

// ---------- Jours et semaines ----------
export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return `${y}-S${Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)}`;
}

export function dailyMissions(d = dayKey()) {
  let seed = [...d].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const pool = [...DAILY_POOL];
  const out: Mission[] = [];
  while (out.length < 3 && pool.length) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const m = pool.splice(seed % pool.length, 1)[0];
    if (!out.some((o) => o.stat === m.stat)) out.push(m);
  }
  return out;
}

// Où en est le cadeau du jour : disponible ou non, et quel jour de la série
export function giftStatus(w: Pick<Wallet, 'gift'>, now = new Date()) {
  const today = dayKey(now), yesterday = dayKey(new Date(now.getTime() - 86400000));
  const g = w.gift;
  if (g && g.last === today) return { available: false, day: g.streak };
  return { available: true, day: g && g.last === yesterday ? (g.streak % DAILY_GIFTS.length) + 1 : 1 };
}

// Compteurs remis à zéro quand le jour ou la semaine change
export function freshProgress(p?: Progress, now = new Date()): Progress {
  const pr: Progress = p ?? { total: {}, day: '', daily: {}, week: '', weekly: {}, claimed: [] };
  const d = dayKey(now), w = weekKey(now);
  return {
    total: pr.total ?? {},
    day: d, daily: pr.day === d ? pr.daily : {},
    week: w, weekly: pr.week === w ? pr.weekly : {},
    claimed: (pr.claimed ?? []).filter((c) => c.endsWith('@t') || c.endsWith('@e') || c.endsWith('@' + d) || c.endsWith('@' + w)),
    rush: pr.rush,
    // on garde les compteurs des événements encore réclamables
    ...(pr.ev ? { ev: Object.fromEntries(Object.entries(pr.ev).filter(([id]) => findEvent(id, now.getTime()))) } : {}),
  };
}

function bump(pr: Progress, stat: Stat, amount = 1, mode: 'add' | 'max' = 'add', now = new Date()): Progress {
  const up = (o: Counts) => ({ ...o, [stat]: mode === 'max' ? Math.max(o[stat] ?? 0, amount) : (o[stat] ?? 0) + amount });
  // chaque événement en cours compte aussi
  const ev = { ...(pr.ev ?? {}) };
  for (const e of liveEvents(now.getTime())) if (e.goals.some((g) => g.stat === stat)) ev[e.id] = up(ev[e.id] ?? {});
  return { ...pr, total: up(pr.total), daily: up(pr.daily), weekly: up(pr.weekly), ...(Object.keys(ev).length ? { ev } : {}) };
}

// ---------- Actions ----------
// Le serveur vérifie d'abord ce qui peut l'être (coups légaux, mat…) puis applique la même règle.
export type Action =
  | { type: 'buy'; item: string }
  | { type: 'equip'; item: string }
  | { type: 'claim'; id: string }
  | { type: 'game'; mode: 'ai' | 'local'; level: number; win: boolean | null; helped: boolean; moves: number; dup?: boolean }
  | { type: 'online'; rated: boolean; win: boolean | null; moves: number }
  | { type: 'puzzle'; id: string; mate: number; daily?: boolean; rush?: boolean }
  | { type: 'rush-start' }
  | { type: 'rush-end' }
  | { type: 'own-puzzle'; moves: string[] }
  | { type: 'daily-gift' }
  | { type: 'spin'; paid: boolean; segment: number; item?: string; coins?: number };

export interface Outcome { wallet: Wallet; error?: string; gain?: { coins: number; gems: number; xp: number }; events: string[] }

export const FREE_CATS: string[] = ['board'];
export function owns(w: Wallet, id: string) {
  const it = findItem(id);
  if (!it) return false;
  // objets réservés (logo des admins) et objets de la roue : seulement s'ils sont dans l'inventaire
  if (it.admin || it.spinOnly || it.eventOnly) return w.owned.includes(id);
  // tous les plateaux sont offerts
  if (FREE_CATS.includes(it.cat)) return true;
  return it.price === 0 || w.owned.includes(id);
}

// ---------- Roue de la chance ----------
// Un tour gratuit par jour, puis SPIN_COST jetons le tour. Elle ne donne que des objets du jeu
// (styles de pièces, effets de coup, cadres), jamais d'argent réel. Le tirage se fait sur le serveur.
export const SPIN_COST = 150;
export const SPIN_SEGMENTS: Rarity[] = ['commun', 'rare', 'commun', 'épique', 'rare', 'commun', 'légendaire', 'rare'];
const SPIN_WEIGHTS: [Rarity, number][] = [['commun', 45], ['rare', 32], ['épique', 17], ['légendaire', 6]];
const SPIN_CATS = ['pieces', 'effect', 'frame'];
export const SPIN_CONSOLATION = 120;   // tout est déjà gagné : des jetons à la place

export function spinFree(w: Pick<Wallet, 'spin'>, now = new Date()) {
  return w.spin?.last !== dayKey(now);
}

// Objets encore à gagner pour une rareté
export function spinPool(w: Wallet, rarity: Rarity) {
  return ITEMS.filter((i) => SPIN_CATS.includes(i.cat) && i.rarity === rarity && !i.admin && (i.spinOnly || i.price > 0) && !owns(w, i.id));
}

// Tirage : une rareté selon les poids, puis un objet pas encore possédé de cette rareté.
export function pickSpin(w: Wallet, rand: () => number): { segment: number; item?: string; coins?: number } {
  let r = rand() * SPIN_WEIGHTS.reduce((s, [, n]) => s + n, 0);
  let rarity: Rarity = 'commun';
  for (const [k, n] of SPIN_WEIGHTS) { if (r < n) { rarity = k; break; } r -= n; }
  // rien à gagner dans cette rareté : on essaie les autres, de la plus proche à la plus lointaine
  const order = SPIN_WEIGHTS.map(([k]) => k);
  const at = order.indexOf(rarity);
  const tries = [...order].sort((a, b) => Math.abs(order.indexOf(a) - at) - Math.abs(order.indexOf(b) - at));
  for (const k of tries) {
    const pool = spinPool(w, k);
    if (pool.length) {
      const item = pool[Math.floor(rand() * pool.length)];
      const segs = SPIN_SEGMENTS.map((x, i) => (x === k ? i : -1)).filter((i) => i >= 0);
      return { segment: segs[Math.floor(rand() * segs.length)], item: item.id };
    }
  }
  return { segment: 0, coins: SPIN_CONSOLATION };
}

export function apply(w0: Wallet, a: Action, now = new Date()): Outcome {
  let w: Wallet = { ...w0, progress: freshProgress(w0.progress, now) };
  const events: string[] = [];
  const gain = { coins: 0, gems: 0, xp: 0 };
  const give = (g: { coins?: number; gems?: number; xp?: number }) => {
    gain.coins += g.coins ?? 0; gain.gems += g.gems ?? 0; gain.xp += g.xp ?? 0;
    w = { ...w, coins: w.coins + (g.coins ?? 0), gems: w.gems + (g.gems ?? 0), xp: w.xp + (g.xp ?? 0) };
  };
  const fail = (error: string): Outcome => ({ wallet: w0, error, events: [] });
  // Note les missions et trophées qui viennent d'être atteints, pour l'affichage
  const track = (stat: Stat, amount = 1, mode: 'add' | 'max' = 'add') => {
    const before = w.progress!;
    const after = bump(before, stat, amount, mode, now);
    for (const m of dailyMissions(after.day)) if (m.stat === stat && (before.daily[stat] ?? 0) < m.goal && (after.daily[stat] ?? 0) >= m.goal) events.push(`🎯 Mission réussie : ${m.text}`);
    for (const m of WEEKLY) if (m.stat === stat && (before.weekly[stat] ?? 0) < m.goal && (after.weekly[stat] ?? 0) >= m.goal) events.push(`🎯 Défi réussi : ${m.text}`);
    for (const t of TROPHIES) if (t.stat === stat && (before.total[stat] ?? 0) < t.goal && (after.total[stat] ?? 0) >= t.goal) events.push(`${t.icon} Trophée débloqué : ${t.name}`);
    for (const e of liveEvents(now.getTime())) for (const g of e.goals) {
      if (g.stat === stat && (before.ev?.[e.id]?.[stat] ?? 0) < g.goal && (after.ev?.[e.id]?.[stat] ?? 0) >= g.goal) events.push(`${e.icon} Objectif réussi : ${g.text}`);
    }
    w = { ...w, progress: after };
  };

  switch (a.type) {
    case 'buy': {
      const item = findItem(a.item);
      if (!item) return fail('Objet inconnu.');
      if (item.admin || item.spinOnly || item.eventOnly) return fail('Cet objet ne se vend pas.');
      if (owns(w, item.id)) return fail('Tu as déjà cet objet.');
      const price = priceOf(item);
      if (w[item.currency] < price) return fail('Pas assez de ' + (item.currency === 'coins' ? 'jetons.' : 'gemmes.'));
      w = { ...w, [item.currency]: w[item.currency] - price, owned: [...w.owned, item.id],
        equipped: item.cat === 'book' ? w.equipped : { ...w.equipped, [item.cat]: item.id } };
      break;
    }
    case 'equip': {
      const item = findItem(a.item);
      if (!item || !owns(w, item.id)) return fail('Objet non acheté.');
      w = { ...w, equipped: { ...w.equipped, [item.cat]: item.id } };
      break;
    }
    case 'claim': {
      const pr = w.progress!;
      // récompense d'événement : « ev:<événement>:<objectif> », ou « ev:<événement>:final » pour l'objet
      if (a.id.startsWith('ev:')) {
        const [, evId, goalId] = a.id.split(':');
        const e = findEvent(evId, now.getTime());
        if (!e) return fail('Événement terminé.');
        const key = `ev:${e.id}:${goalId}@e`;
        if (pr.claimed.includes(key)) return fail('Déjà réclamé.');
        if (goalId === 'final') {
          if (!e.final) return fail('Pas d\u2019objet pour cet événement.');
          if (!e.goals.every((g) => pr.claimed.includes(`ev:${e.id}:${g.id}@e`))) return fail('Termine d\u2019abord tous les objectifs.');
          const it = findItem(e.final.item);
          if (it && !w.owned.includes(it.id)) w = { ...w, owned: [...w.owned, it.id] };
          events.push(`${e.icon} Gagné : ${e.final.text}`);
        } else {
          const g = e.goals.find((x) => x.id === goalId);
          if (!g) return fail('Objectif inconnu.');
          if ((pr.ev?.[e.id]?.[g.stat] ?? 0) < g.goal) return fail('Objectif pas encore atteint.');
          give(g);
        }
        w = { ...w, progress: { ...w.progress!, claimed: [...w.progress!.claimed, key] } };
        break;
      }
      const m = dailyMissions(pr.day).find((x) => x.id === a.id) ?? WEEKLY.find((x) => x.id === a.id);
      const t = TROPHIES.find((x) => x.id === a.id);
      const tag = t ? 't' : WEEKLY.some((x) => x.id === a.id) ? pr.week : pr.day;
      const key = `${a.id}@${tag}`;
      if (pr.claimed.includes(key)) return fail('Déjà réclamé.');
      if (m) {
        const counts = WEEKLY.includes(m) ? pr.weekly : pr.daily;
        if ((counts[m.stat] ?? 0) < m.goal) return fail('Mission pas encore terminée.');
        give(m);
      } else if (t) {
        if ((pr.total[t.stat] ?? 0) < t.goal) return fail('Trophée pas encore débloqué.');
        give({ gems: t.gems });
      } else return fail('Mission inconnue.');
      w = { ...w, progress: { ...w.progress!, claimed: [...w.progress!.claimed, key] } };
      break;
    }
    case 'game': {
      track('games'); track('moves', Math.min(300, Math.max(0, a.moves)));
      if (a.mode === 'ai' && (w.progress!.daily.aiRewards ?? 0) < MAX_AI_REWARDS) {
        w = { ...w, progress: { ...w.progress!, daily: { ...w.progress!.daily, aiRewards: (w.progress!.daily.aiRewards ?? 0) + 1 } } };
        const r = aiReward(a.level, a.win, a.helped);
        give({ ...r, coins: r.coins * coinBoost(now.getTime()) });
      }
      if (a.win && a.mode === 'ai') { track('wins'); track('aiWins'); if (a.level >= 5) track('hardWins'); }
      // Défi des 7 IA : un niveau compte quand il est battu sans aide (le serveur a vérifié le mat)
      if (a.win && a.mode === 'ai' && !a.helped && !a.dup && Number.isInteger(a.level) && a.level >= 0 && a.level < AI_LEVEL_COUNT) {
        const beaten = w.beaten ?? [];
        if (!beaten.includes(a.level)) {
          w = { ...w, beaten: [...beaten, a.level].sort((x, y) => x - y) };
          events.push(`🏅 Défi des 7 IA : ${w.beaten!.length}/${AI_LEVEL_COUNT}`);
        }
        track('aiLevels', w.beaten!.length, 'max');
      }
      break;
    }
    case 'online': {
      track('games'); track('onlineGames'); track('moves', Math.min(300, a.moves));
      if (a.win) { track('wins'); track('onlineWins'); }
      give(onlineReward(a.rated, a.win));
      break;
    }
    case 'puzzle': {
      if (a.rush) {
        const r = w.progress!.rush;
        if (!r || now.getTime() - r.start > (RUSH_TIME + 15) * 1000) return fail('Le rush est terminé.');
        if ((w.progress!.daily.rushPuzzles ?? 0) >= MAX_RUSH_PUZZLES) return fail('Limite du jour atteinte.');
        w = { ...w, progress: { ...w.progress!, rush: { ...r, count: r.count + 1 },
          daily: { ...w.progress!.daily, rushPuzzles: (w.progress!.daily.rushPuzzles ?? 0) + 1 } } };
        track('puzzles');
        break;
      }
      const key = a.daily ? `${a.id}@${w.progress!.day}` : a.id;
      if ((w.solved ?? []).includes(key)) return fail('Déjà résolu.');
      w = { ...w, solved: [...(w.solved ?? []), key].slice(-1000) };
      track('puzzles');
      give(a.daily ? { coins: DAILY_PUZZLE.coins, gems: DAILY_PUZZLE.gems, xp: DAILY_PUZZLE.coins } : { coins: PUZZLE_COINS[a.mate] ?? 5, xp: PUZZLE_COINS[a.mate] ?? 5 });
      break;
    }
    case 'rush-start':
      w = { ...w, progress: { ...w.progress!, rush: { start: now.getTime(), count: 0 } } };
      break;
    case 'rush-end': {
      const r = w.progress!.rush;
      if (!r) return fail('Aucun rush en cours.');
      track('rushBest', r.count, 'max');
      give({ coins: r.count * 3, xp: r.count * 4 });
      w = { ...w, progress: { ...w.progress!, rush: undefined } };
      break;
    }
    case 'daily-gift': {
      const st = giftStatus(w, now);
      if (!st.available) return fail('Cadeau déjà récupéré aujourd\u2019hui. Reviens demain !');
      const g = DAILY_GIFTS[st.day - 1];
      give({ coins: g.coins, gems: g.gems, xp: 10 });
      w = { ...w, gift: { last: dayKey(now), streak: st.day } };
      break;
    }
    case 'spin': {
      if (!a.paid && !spinFree(w, now)) return fail('Tour gratuit déjà utilisé aujourd\u2019hui.');
      if (a.paid && w.coins < SPIN_COST) return fail('Pas assez de jetons.');
      if (a.paid) w = { ...w, coins: w.coins - SPIN_COST };
      else w = { ...w, spin: { last: dayKey(now) } };
      if (a.item) {
        const it = findItem(a.item);
        if (!it || !SPIN_CATS.includes(it.cat) || it.admin) return fail('Objet inconnu.');
        if (!w.owned.includes(it.id)) w = { ...w, owned: [...w.owned, it.id] };
        events.push(`🎡 Gagné à la roue : ${it.name}`);
      } else give({ coins: a.coins ?? 0 });
      break;
    }
    case 'own-puzzle': {
      const p = { id: 'own-' + now.getTime(), mate: 1, moves: a.moves.slice(0, -1), solution: a.moves.slice(-1), own: true };
      w = { ...w, myPuzzles: [p, ...(w.myPuzzles ?? [])].slice(0, 30) };
      break;
    }
  }
  return { wallet: w, gain, events };
}

// Profil d'invité accepté à l'inscription : on plafonne, pour éviter les jetons « fabriqués ».
export function sanitizeGuest(raw: Partial<Wallet> | null | undefined): Wallet {
  const num = (v: unknown, max: number, def: number) => (typeof v === 'number' && v >= 0 ? Math.min(Math.floor(v), max) : def);
  const owned = Array.isArray(raw?.owned) ? raw!.owned.filter((id) => { const it = typeof id === 'string' ? findItem(id) : undefined; return !!it && !it.admin && !it.spinOnly && !it.eventOnly && it.currency === 'coins' && it.price <= 300; }).slice(0, 3) : [];
  const equipped: Record<string, string> = { ...DEFAULT_EQUIPPED };
  for (const [cat, id] of Object.entries(raw?.equipped ?? {})) {
    const it = findItem(id);
    if (it && it.cat === cat && !it.admin && !it.spinOnly && !it.eventOnly && (it.price === 0 || owned.includes(id))) equipped[cat] = id;
  }
  // le cadeau déjà récupéré en invité suit le joueur : pas de deuxième cadeau le même jour
  const g = raw?.gift;
  const gift = g && typeof g.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.last) && Number.isInteger(g.streak) && g.streak >= 1 && g.streak <= DAILY_GIFTS.length
    ? { last: g.last, streak: g.streak } : undefined;
  return { coins: num(raw?.coins, 500, 100), gems: num(raw?.gems, 10, 5), xp: num(raw?.xp, 2000, 0), owned, equipped, ...(gift ? { gift } : {}) };
}

export const newWallet = (): Wallet => ({ coins: 100, gems: 5, xp: 0, owned: [], equipped: { ...DEFAULT_EQUIPPED } });
