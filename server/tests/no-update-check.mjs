// Avant chaque commande, wrangler télécharge tout son historique npm pour savoir s'il est à jour :
// plusieurs minutes sur une connexion lente. Sa réponse est gardée une heure dans ce petit fichier ;
// on le marque comme récent pour que l'essai et les tests démarrent tout de suite.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function skipUpdateCheck() {
  const dir = join(tmpdir(), 'update-check'), file = join(dir, 'wrangler-latest.json');
  let latest = '0.0.0';
  try { latest = JSON.parse(readFileSync(file, 'utf8')).latest ?? latest; } catch { /* pas encore de fichier */ }
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify({ latest, lastUpdate: Date.now() }));
}