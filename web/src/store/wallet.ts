import { toast } from '../components/Toast';
import { apply, type Action } from '../../../shared/economy';
import { call, getSession } from './auth';
import { getProfile, replaceProfile, updateProfile, type Profile } from './profile';

// elo : seulement après une partie contre l'IA, avec un compte
export type EloChange = { elo: number; delta: number; rated: boolean };
type Gain = { coins: number; gems: number; xp: number; elo?: EloChange };

// Une action sur le portefeuille : le serveur décide (compte) ou on applique les mêmes règles ici (invité).
// `proof` part au serveur pour qu'il vérifie (coups de la partie, solution du puzzle…).
export async function act(action: Action, proof: Record<string, unknown> = {}): Promise<Gain | null> {
  const session = getSession();
  try {
    if (session) {
      const r = await call<{ profile: Partial<Profile>; gain: Gain; events: string[]; elo?: EloChange }>('/act', {
        method: 'POST', body: JSON.stringify({ ...action, ...proof }),
      });
      replaceProfile({ ...r.profile, name: session.user.name });
      r.events.forEach((e) => toast(e, 'ok'));
      return { ...r.gain, elo: r.elo };
    }
    const out = apply(getProfile(), action);
    if (out.error) throw new Error(out.error);
    updateProfile(out.wallet);
    out.events.forEach((e) => toast(e, 'ok'));
    return out.gain ?? null;
  } catch (e) {
    toast((e as Error).message, 'error');
    return null;
  }
}
