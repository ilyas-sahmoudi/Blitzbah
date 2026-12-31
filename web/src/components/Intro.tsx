import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { INTRO_TIMES, introSound, introSoundReady } from '../game/sound';
import './Intro.css';

// Intro à l'ouverture du site (textes en anglais, quelle que soit la langue choisie) : l'écusson se dessine, le cavalier se pose, le nom apparaît,
// puis tout s'efface sur l'accueil (déjà chargé derrière). Une fois par visite du navigateur.
// Un clic ou une touche passe l'intro (et fait entendre le son si le navigateur l'avait bloqué).
const KEY = 'shmd.intro';
const LENGTH = 4350;       // ms avant le fondu de sortie (5 s en tout avec le fondu)
const FADE = 650;

function seenThisVisit() {
  try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; }
}

// Tant que l'intro se joue, les fenêtres d'accueil (cadeau du jour, bonus) attendent.
let playing = !seenThisVisit();
const listeners = new Set<() => void>();
function setPlaying(v: boolean) { if (playing !== v) { playing = v; listeners.forEach((l) => l()); } }
export function useIntroPlaying() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => playing);
}

export function Intro() {
  const [phase, setPhase] = useState<'play' | 'out' | 'done'>(() => (seenThisVisit() ? 'done' : 'play'));
  const played = useRef(false);
  const fadeSound = useRef<() => void>(() => {});

  useEffect(() => {
    if (phase !== 'play') return;
    try { sessionStorage.setItem(KEY, '1'); } catch { /* navigation privée */ }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    introSoundReady().then((ok) => { if (ok && !played.current) { played.current = true; fadeSound.current = introSound(0); } });
    const end = setTimeout(() => setPhase('out'), reduced ? 900 : LENGTH);
    const skip = () => {
      if (!played.current) { played.current = true; introSound(INTRO_TIMES.chord - 0.1); }   // son débloqué par ce geste : juste l'accord
      else fadeSound.current();                                          // le son déjà lancé s'éteint
      setPhase('out');
    };
    window.addEventListener('pointerdown', skip, { once: true });
    window.addEventListener('keydown', skip, { once: true });
    return () => { clearTimeout(end); window.removeEventListener('pointerdown', skip); window.removeEventListener('keydown', skip); };
  }, [phase]);

  useEffect(() => { if (phase === 'done') setPlaying(false); }, [phase]);

  useEffect(() => {
    if (phase !== 'out') return;
    const id = setTimeout(() => setPhase('done'), FADE);
    return () => clearTimeout(id);
  }, [phase]);

  if (phase === 'done') return null;
  return (
    <div className={`intro ${phase === 'out' ? 'intro-out' : ''}`} role="presentation" aria-hidden="true" translate="no">
      <div className="intro-glow" />
      <div className="intro-squares">{Array.from({ length: 8 }, (_, i) => <span key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>
      <div className="intro-stage">
        <svg viewBox="0 0 100 110" className="intro-crest">
          <defs>
            <linearGradient id="intro-shield" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--crest-shield-a, #2a2a30)' }} />
              <stop offset="1" style={{ stopColor: 'var(--crest-shield-b, #0b0b0e)' }} />
            </linearGradient>
            <linearGradient id="intro-metal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--gold-2, #fff2bf)' }} />
              <stop offset="0.45" style={{ stopColor: 'var(--gold, #f5c542)' }} />
              <stop offset="1" style={{ stopColor: 'var(--gold-dark, #a8781a)' }} />
            </linearGradient>
            <linearGradient id="intro-shine" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <clipPath id="intro-clip"><path d="M50 4 L92 18 V52 C92 78 72 96 50 106 C28 96 8 78 8 52 V18 Z" /></clipPath>
          </defs>
          <path className="intro-shield-fill" d="M50 4 L92 18 V52 C92 78 72 96 50 106 C28 96 8 78 8 52 V18 Z" fill="url(#intro-shield)" />
          <path className="intro-shield-line" pathLength={1} d="M50 4 L92 18 V52 C92 78 72 96 50 106 C28 96 8 78 8 52 V18 Z" fill="none" stroke="url(#intro-metal)" strokeWidth="6" strokeLinejoin="round" />
          <g className="intro-knight">
            <g transform="translate(17 16) scale(1.45)" stroke="var(--crest-line, #1a1208)" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
              <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" fill="url(#intro-metal)" />
              <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" fill="url(#intro-metal)" />
              <circle cx="9" cy="25.5" r="0.6" fill="var(--crest-line, #1a1208)" />
            </g>
          </g>
          <g clipPath="url(#intro-clip)">
            <rect className="intro-shine" x="-60" y="0" width="40" height="110" fill="url(#intro-shine)" transform="skewX(-18)" />
            <rect className="intro-shine intro-shine-2" x="-60" y="0" width="40" height="110" fill="url(#intro-shine)" transform="skewX(-18)" />
          </g>
        </svg>
        <div className="intro-name">
          <span className="intro-shmd">{'BLITZBAH'.split('').map((c, i) => <b key={i} style={{ '--i': i } as React.CSSProperties}>{c}</b>)}</span>
          <span className="intro-chess">CHESS</span>
        </div>
        <p className="intro-tag">Play, learn, improve.</p>
      </div>
      <p className="intro-skip">Tap anywhere to skip</p>
    </div>
  );
}
