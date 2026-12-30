// Classement Elo, comme sur chess.com. Le même calcul sert aux parties en ligne et contre l'IA ;
// c'est toujours le serveur qui l'applique.

// Niveau choisi par le joueur à l'inscription : son Elo de départ
export const START_LEVELS = [
  { elo: 400, name: 'Débutant', text: 'Je découvre les règles' },
  { elo: 800, name: 'Intermédiaire', text: 'Je joue de temps en temps' },
  { elo: 1200, name: 'Avancé', text: 'Je joue souvent' },
  { elo: 1600, name: 'Expert', text: 'Je joue en club ou en tournoi' },
];
export const DEFAULT_ELO = 1200;      // compte sans niveau choisi
export const MIN_ELO = 100;

// Les 7 niveaux de l'IA et leur Elo
export const AI_LEVELS = ['Débutant', 'Novice', 'Facile', 'Moyen', 'Confirmé', 'Difficile', 'Expert'];
export const BOT_ELO = [250, 400, 600, 800, 1000, 1250, 1600];
export const botId = (level: number) => `ia:${level}`;

// Bots de la « Partie rapide » : quand personne n'est libre, on propose un bot, toujours présenté comme un bot.
export const BOT_NAMES = ['Toubkal', 'Atlas', 'Argan', 'Zellige', 'Sahara', 'Ifrane', 'Cèdre', 'Saphir', 'Faucon', 'Medina', 'Orion', 'Nova'];
// Niveau de l'IA dont l'Elo est le plus proche de celui du joueur
export function closestBotLevel(elo: number) {
  let best = 0;
  BOT_ELO.forEach((e, i) => { if (Math.abs(e - elo) < Math.abs(BOT_ELO[best] - elo)) best = i; });
  return best;
}
// Anciennes parties (4 niveaux) : « bot:0 » à « bot:3 » = Facile, Moyen, Difficile, Expert
const OLD_BOT_LEVEL = [2, 3, 5, 6];
export function botLevel(id: string) {
  const m = /^ia:([0-6])$/.exec(id);
  if (m) return Number(m[1]);
  const old = /^bot:([0-3])$/.exec(id);
  return old ? OLD_BOT_LEVEL[Number(old[1])] : null;
}

// K : de combien une partie fait bouger l'Elo.
// 10 au-dessus de 2400, sinon 40 pour les 30 premières parties classées, puis 20.
export function kFactor(elo: number, ratedGames: number) {
  if (elo > 2400) return 10;
  return ratedGames < 30 ? 40 : 20;
}

// Nouvel Elo après une partie. score : 1 victoire, 0,5 nulle, 0 défaite.
export function newElo(elo: number, ratedGames: number, opponent: number, score: number) {
  const expected = 1 / (1 + 10 ** ((opponent - elo) / 400));
  return Math.max(MIN_ELO, elo + Math.round(kFactor(elo, ratedGames) * (score - expected)));
}

export const scoreOf = (win: boolean | null) => (win === null ? 0.5 : win ? 1 : 0);
