import { useId } from 'react';

// Le logo du jeu (écusson + cavalier), dessiné aux couleurs du thème choisi :
// fond sombre, bordure et cavalier dans la couleur du thème (or, argent, rose, bleu, noir mat…).
export function CrestLogo({ size = 36 }: { size?: number }) {
  const id = useId().replace(/:/g, '');
  const metal = `metal-${id}`, shield = `shield-${id}`;
  return (
    <svg viewBox="0 0 100 110" width={size} height={size} aria-label="Logo SHMD Chess" role="img" className="crest-logo">
      <defs>
        <linearGradient id={shield} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--crest-shield-a, #2a2a30)' }} />
          <stop offset="1" style={{ stopColor: 'var(--crest-shield-b, #0b0b0e)' }} />
        </linearGradient>
        <linearGradient id={metal} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--gold-2, #fff2bf)' }} />
          <stop offset="0.45" style={{ stopColor: 'var(--gold, #f5c542)' }} />
          <stop offset="1" style={{ stopColor: 'var(--gold-dark, #a8781a)' }} />
        </linearGradient>
      </defs>
      <path d="M50 4 L92 18 V52 C92 78 72 96 50 106 C28 96 8 78 8 52 V18 Z" fill={`url(#${shield})`} stroke={`url(#${metal})`} strokeWidth="6" />
      <g transform="translate(17 16) scale(1.45)" stroke="var(--crest-line, #1a1208)" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" fill={`url(#${metal})`} />
        <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" fill={`url(#${metal})`} />
        <circle cx="9" cy="25.5" r="0.6" fill="var(--crest-line, #1a1208)" />
      </g>
    </svg>
  );
}
