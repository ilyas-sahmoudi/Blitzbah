import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { eventsAt, isLive, type EventGoal, type GameEvent } from '../../../shared/events';
import type { Profile } from './profile';

// L'heure qui avance, pour les comptes à rebours des événements
export function useNow(every = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), every); return () => clearInterval(id); }, [every]);
  return now;
}
export const useEvents = () => { const now = useNow(); return { now, events: eventsAt(now) }; };

export const goalCount = (p: Profile, e: GameEvent, g: EventGoal) => Math.min(g.goal, p.progress?.ev?.[e.id]?.[g.stat] ?? 0);
export const goalClaimed = (p: Profile, e: GameEvent, id: string) => (p.progress?.claimed ?? []).includes(`ev:${e.id}:${id}@e`);
export const allClaimed = (p: Profile, e: GameEvent) => e.goals.every((g) => goalClaimed(p, e, g.id));

// Récompenses prêtes à réclamer (pastille rouge)
export function eventsClaimable(p: Profile, now = Date.now()) {
  let n = 0;
  for (const e of eventsAt(now)) {
    if (!isLive(e, now)) continue;
    for (const g of e.goals) if (!goalClaimed(p, e, g.id) && goalCount(p, e, g) >= g.goal) n++;
    if (e.final && allClaimed(p, e) && !goalClaimed(p, e, 'final')) n++;
  }
  return n;
}

// « 6 j 22 h », « 5 h 12 min », « 12 min »
export function duration(ms: number) {
  const m = Math.max(1, Math.floor(ms / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), min = m % 60;
  if (d > 0) return t('{d} j {h} h', { d, h });
  if (h > 0) return t('{h} h {m} min', { h, m: min });
  return t('{m} min', { m: min });
}
export const countdown = (e: GameEvent, now: number) =>
  isLive(e, now) ? t('Se termine dans {time}', { time: duration(e.end - now) }) : t('Commence dans {time}', { time: duration(e.start - now) });
