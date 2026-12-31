import type { PlacementAnswer } from '../../../shared/placement';

// Test de niveau fait en invité : les réponses attendent dans le navigateur.
// À la connexion (ou à la création du compte), elles sont envoyées au serveur, qui fixe l'Elo de départ.
const KEY = 'blitz.placement';

export function savePendingPlacement(answers: PlacementAnswer[]) {
  try { localStorage.setItem(KEY, JSON.stringify({ answers, at: Date.now() })); } catch { /* navigation privée */ }
}
export function pendingPlacement(): PlacementAnswer[] | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(v?.answers) ? v.answers : null;
  } catch { return null; }
}
export function clearPendingPlacement() {
  try { localStorage.removeItem(KEY); } catch { /* rien */ }
}

// ouvre la fenêtre du test, depuis n'importe quelle page
export const openPlacement = () => window.dispatchEvent(new CustomEvent('blitz-placement'));

// Faut-il proposer le test ? Compte : pas encore fait et un classement encore vierge. Invité : pas encore fait ici.
export function placementWanted(user: { placementElo?: number | null; ratedGames?: number; aiRatedGames?: number } | null | undefined) {
  if (!user) return !pendingPlacement();
  return user.placementElo == null && ((user.ratedGames ?? 0) === 0 || (user.aiRatedGames ?? 0) === 0);
}
