// « Sigma » : morceau original de SHMD Chess, phonk calme et sombre pour les parties.
// Usage : node tools/audio/make-sigma.mjs <fichier.wav>
import { writeFileSync } from 'node:fs';
import { hz, master, noise, piano, RATE, reverb, strings, track, wav } from './synth.mjs';

const BEAT = 60 / 122, BAR = BEAT * 4, BARS = 64;
const dry = track(BAR * BARS + 2.5), wet = track(BAR * BARS + 2.5);

function tone(out, t, len, fn, gl = 1, gr = 1) {
  const s0 = Math.round(t * RATE), n = Math.min(Math.round(len * RATE), out.l.length - s0);
  for (let i = 0; i < n; i++) { const v = fn(i / RATE); out.l[s0 + i] += v * gl; out.r[s0 + i] += v * gr; }
}
// Basse 808 : sinus un peu chauffé, qui glisse vers sa note
function bass(t, dur, midi, vel, from = midi) {
  const f = hz(midi), f0 = hz(from); let ph = 0;
  tone(dry, t, dur + 0.08, (s) => {
    ph += (f + (f0 - f) * Math.exp(-s / 0.05)) / RATE;
    const env = Math.min(1, s / 0.006) * Math.exp(-s / 1.1) * (s > dur ? Math.exp(-(s - dur) / 0.02) : 1);
    return Math.tanh(1.7 * Math.sin(2 * Math.PI * ph)) * env * vel * 0.34;
  });
}
function kick(t, vel) {
  let ph = 0;
  tone(dry, t, 0.28, (s) => { ph += (44 + 95 * Math.exp(-s / 0.022)) / RATE; return Math.sin(2 * Math.PI * ph) * Math.exp(-s / 0.075) * Math.min(1, s / 0.002) * vel * 0.5; });
}
// Cloche typique du phonk, mais feutrée
function bell(t, midi, vel, pan = 0) {
  const f = hz(midi);
  const v = (s) => {
    let y = 0;
    for (const n of [1, 3, 5]) y += Math.sin(2 * Math.PI * f * n * s) / n ** 1.5 + 0.7 * Math.sin(2 * Math.PI * f * 1.504 * n * s) / n ** 1.7;
    return y * (0.75 * Math.exp(-s / 0.07) + 0.25 * Math.exp(-s / 0.32)) * Math.min(1, s / 0.004) * vel * 0.1;
  };
  tone(dry, t, 0.9, (s) => v(s) * 0.5, 1 - pan, 1 + pan);
  tone(wet, t, 0.9, v, 1 - pan, 1 + pan);
}
const clap = (t, v) => { for (const d of [0, 0.011, 0.023]) noise(wet, t + d, d > 0.02 ? 0.06 : 0.008, 0.2 * v, 1500, 0.9, 1); };
const hat = (t, v) => noise(dry, t, 0.014, 0.16 * v, 7000, 0.8, 1.1);

// fa dièse mineur : quatre accords de deux mesures
const CHORDS = [[30, [54, 57, 61, 64]], [26, [54, 57, 62, 64]], [35, [54, 59, 62, 66]], [37, [53, 56, 61, 64]]];
// mélodie de la cloche : [temps, note] sur deux mesures
const RIFFS = [
  [[0, 66], [0.75, 66], [1.5, 69], [2.5, 68], [3, 66], [4, 61], [5.5, 64], [6.5, 66]],
  [[0, 66], [0.75, 66], [1.5, 69], [2.5, 71], [3, 69], [4, 66], [5.5, 64], [6.5, 62]],
  [[0, 71], [0.75, 71], [1.5, 74], [2.5, 73], [3, 71], [4, 66], [5.5, 69], [6.5, 71]],
  [[0, 68], [0.75, 68], [1.5, 71], [2.5, 69], [3, 68], [4, 65], [5.5, 61], [6.5, 65]],
];
for (let bar = 0; bar < BARS; bar += 2) {
  const [root, notes] = CHORDS[(bar / 2) % 4], t0 = bar * BAR + 0.05;
  const drums = (bar >= 16 && bar < 32) || (bar >= 40 && bar < 60);
  const riff = bar >= 8 && bar < 60 && !(bar >= 32 && bar < 36);
  const soft = bar < 16 || (bar >= 32 && bar < 40);
  notes.forEach((m) => strings(wet, t0, BAR * 2 - 0.1, m, soft ? 0.34 : 0.27, 0.08));
  if (riff) RIFFS[(bar / 2) % 4].forEach(([b, m], i) => bell(t0 + b * BEAT, m, soft ? 0.5 : 0.75, i % 2 ? 0.25 : -0.25));
  if (bar >= 40 && bar < 60) [0, 3, 6].forEach((b, i) => piano(wet, t0 + b * BEAT, BEAT * 2, notes[(i * 2) % 4] + 24, 0.32));
  if (bar >= 32 && bar < 40) notes.forEach((m, i) => piano(wet, t0 + i * BEAT * 2, BEAT * 3, m + 12, 0.4));
  if (drums) {
    bass(t0, BEAT * 2.4, root, 1); bass(t0 + 2.5 * BEAT, BEAT * 1.2, root, 0.8);
    bass(t0 + 4 * BEAT, BEAT * 1.4, root, 0.9); bass(t0 + 5.5 * BEAT, BEAT * 2.2, root, 0.9, root + 12);
    for (const b of [0, 2.5, 4, 5.5]) kick(t0 + b * BEAT, 0.8);
    clap(t0 + 2 * BEAT, 0.8); clap(t0 + 6 * BEAT, 0.8);
    for (let e = 0; e < 16; e++) hat(t0 + e * BEAT / 2, e % 2 ? 0.8 : 0.45);
    [7.5, 7.66, 7.83].forEach((b) => hat(t0 + b * BEAT, 0.4));
  } else if (bar >= 8) { bass(t0, BEAT * 3, root, 0.55); bass(t0 + 4 * BEAT, BEAT * 3, root, 0.5); }
}
reverb(wet, 0.55, 0.86);
for (let i = 0; i < dry.l.length; i++) { dry.l[i] += wet.l[i] * 0.75; dry.r[i] += wet.r[i] * 0.75; }
// filtre doux : rien d'agressif, la partie reste au premier plan
for (const c of [dry.l, dry.r]) { let a = 0, b = 0; for (let i = 0; i < c.length; i++) { a += 0.36 * (c[i] - a); b += 0.36 * (a - b); c[i] = b; } }
writeFileSync(process.argv[2], wav(master(dry, { rms: 0.1, peak: 0.85, fadeOut: 5 })));
console.log('sigma', (dry.l.length / RATE).toFixed(1) + ' s');
