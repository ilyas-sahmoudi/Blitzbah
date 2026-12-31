import { useEffect } from 'react';
import { momentOf, type Input } from './moment';
import { resetMusicMoment, setMusicMoment } from './musicEngine';

// La musique « Match » suit la partie : ouverture au début, tension sur un échec, zeitnot quand la pendule presse…
export function useMatchMusic(i: Input) {
  useEffect(() => { resetMusicMoment(); }, []);
  const m = momentOf(i);
  useEffect(() => { if (!i.finished) setMusicMoment(m); }, [m, i.finished]);
}
