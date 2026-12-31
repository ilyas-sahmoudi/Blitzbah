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

// Roue de la chance : seulement avec un compte, le tirage se fait sur le serveur.
export type SpinResult = { segment: number; item?: string; coins?: number };
export async function spinWheel(paid: boolean): Promise<SpinResult | null> {
  const session = getSession();
  if (!session) { toast('Connecte-toi pour tourner la roue.', 'error'); return null; }
  try {
    const r = await call<{ profile: Partial<Profile>; spin: SpinResult }>('/act', { method: 'POST', body: JSON.stringify({ type: 'spin', paid }) });
    // Le prix du tour et le tour gratuit utilisé comptent tout de suite ;
    // le lot (objet ou jetons gagnés) arrive à la fin de l'animation, pour garder la surprise.
    pendingSpinProfile = { ...r.profile, name: session.user.name };
    updateProfile({ coins: (r.profile.coins ?? getProfile().coins) - (r.spin.coins ?? 0), gems: r.profile.gems ?? getProfile().gems, spin: r.profile.spin });
    return r.spin;
  } catch (e) {
    toast((e as Error).message, 'error');
    return null;
  }
}
let pendingSpinProfile: Partial<Profile> | null = null;
// appelé à la fin de l'animation, ou si on quitte la roue avant (le lot n'est jamais perdu)
export function revealSpin() {
  if (pendingSpinProfile) replaceProfile(pendingSpinProfile);
  pendingSpinProfile = null;
}
