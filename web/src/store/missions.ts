import { dailyMissions, freshProgress, TROPHIES, WEEKLY } from '../../../shared/economy';
import { useProfile } from './profile';
import { act } from './wallet';

export { TROPHIES };
export type { Progress, Stat } from '../../../shared/economy';

export const claim = (id: string) => act({ type: 'claim', id });

export function useMissions() {
  const p = useProfile();
  const pr = freshProgress(p.progress);
  const row = (m: (typeof WEEKLY)[number], counts: Record<string, number | undefined>, tag: string) => {
    const value = Math.min(m.goal, counts[m.stat] ?? 0);
    return { ...m, value, done: value >= m.goal, claimed: pr.claimed.includes(`${m.id}@${tag}`), tag };
  };
  return {
    daily: dailyMissions(pr.day).map((m) => row(m, pr.daily, pr.day)),
    weekly: WEEKLY.map((m) => row(m, pr.weekly, pr.week)),
    trophies: TROPHIES.map((t) => {
      const value = Math.min(t.goal, pr.total[t.stat] ?? 0);
      return { ...t, value, done: value >= t.goal, claimed: pr.claimed.includes(`${t.id}@t`) };
    }),
    total: pr.total,
  };
}

// Nombre de récompenses à réclamer (pastille 🎁)
export function useClaimable() {
  const m = useMissions();
  return [...m.daily, ...m.weekly, ...m.trophies].filter((x) => x.done && !x.claimed).length;
}
