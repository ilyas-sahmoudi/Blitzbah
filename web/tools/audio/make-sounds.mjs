// Fabrique les sons du jeu. Usage : node tools/audio/make-sounds.mjs <dossier de sortie>
// Les sons courts restent en WAV (départ immédiat) ; victory.wav est ensuite converti en MP3 (to-mp3.ps1).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { master, noise, piano, reverb, strings, timpani, track, wav, wood } from './synth.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('Dossier de sortie manquant');
mkdirSync(dir, { recursive: true });
const save = (name, x, mono = true) => { writeFileSync(join(dir, name), wav(x, mono)); console.log(name, (x.l.length / 44100).toFixed(2) + ' s'); };

// Une pièce posée sur le plateau
let x = track(0.2); wood(x, 0.002, { pitch: 1, amp: 0.6 }); save('move.wav', master(x, { peak: 0.6, fadeOut: 0.03 }));

// Prise : la pièce cogne l'autre, puis se pose, plus lourde
x = track(0.34);
wood(x, 0.002, { pitch: 1.45, amp: 0.55, body: 0.5 });
wood(x, 0.075, { pitch: 0.78, amp: 0.95, body: 1.5 });
noise(x, 0.075, 0.02, 0.25, 500);
save('capture.wav', master(x, { peak: 0.88, fadeOut: 0.04 }));

// Échec : la pièce se pose et deux notes préviennent
x = track(1.1);
wood(x, 0.002, { amp: 0.5 });
piano(x, 0.06, 0.12, 76, 0.75); piano(x, 0.19, 0.5, 83, 0.8);
save('check.wav', master(reverb(x, 0.12, 0.7), { peak: 0.7, fadeOut: 0.3 }));

// Défaite : une cadence douce en la mineur
x = track(3.6);
[[0, 76], [0.32, 72], [0.64, 71], [1.05, 69]].forEach(([t, m]) => piano(x, t, t > 1 ? 1.6 : 0.6, m, 0.55));
[[0, 57], [0, 60], [0.64, 52], [0.64, 56], [1.05, 45], [1.05, 57], [1.05, 60]].forEach(([t, m]) => piano(x, t, t > 1 ? 1.6 : 0.6, m, 0.4));
save('defeat.wav', master(reverb(x, 0.25), { peak: 0.6, fadeOut: 0.8 }));

// Nulle : deux accords calmes
x = track(2.6);
[53, 60, 65, 69].forEach((m) => piano(x, 0, 0.6, m, 0.5));
[48, 60, 64, 67].forEach((m) => piano(x, 0.6, 1.2, m, 0.5));
save('draw.wav', master(reverb(x, 0.22), { peak: 0.6, fadeOut: 0.6 }));

// Victoire : l'Hymne à la joie (Beethoven, 9e symphonie), en ré majeur
const beat = 60 / 138;
const D = 74, E = 76, F = 78, G = 79, A = 81;
const phrase = (end) => [[F, 1], [F, 1], [G, 1], [A, 1], [A, 1], [G, 1], [F, 1], [E, 1], [D, 1], [D, 1], [E, 1], [F, 1], ...end];
const tune = [...phrase([[F, 1.5], [E, 0.5], [E, 2]]), ...phrase([[E, 1.5], [D, 0.5], [D, 3]])];
// un accord toutes les deux noires : basse puis notes du milieu
const DM = [38, 57, 62, 66], AM = [45, 57, 61, 64], GM = [43, 59, 62, 67], BM = [47, 59, 62, 66];
const chords = [DM, DM, AM, DM, BM, GM, DM, AM, DM, DM, AM, DM, BM, GM, AM, DM];
x = track(beat * 32 + 3.2);
let t = 0.02;
for (const [m, d] of tune) {
  const second = t > beat * 15.9, last = t > beat * 29.9;
  const len = d * beat;
  piano(x, t, len * 0.95 + (last ? 1 : 0), m, 0.85); piano(x, t, len * 0.95, m - 12, 0.6);
  strings(x, t, len * 0.92 + (last ? 0.6 : 0), m, second ? 0.8 : 0.5, 0.42);
  if (second) { strings(x, t, len * 0.92 + (last ? 0.6 : 0), m - 12, 0.7, 0.45); piano(x, t, len, m + 12, 0.5); }
  t += len;
}
chords.forEach((c, i) => {
  const at = 0.02 + i * 2 * beat, second = i >= 8, last = i === 15, len = beat * 2 + (last ? 1.3 : 0);
  piano(x, at, len * 0.95, c[0], 0.7); piano(x, at, len * 0.95, c[0] - (c[0] > 40 ? 12 : 0), 0.5);
  c.slice(1).forEach((m) => { piano(x, at, len * 0.9, m, 0.42); if (!last) piano(x, at + beat, beat * 0.8, m, 0.34); strings(x, at, len * 0.95, m, second ? 0.42 : 0.26, 0.3); });
  if (second) { timpani(x, at, i % 2 ? 45 : 38, 0.8); if (i === 14) for (let k = 0; k < 8; k++) timpani(x, at + k * beat / 4, 45, 0.35 + k * 0.05); }
  if (i === 8 || last) { noise(x, at, 0.45, 0.1, 6500); timpani(x, at, 38, 1); }
});
save('victory.wav', master(reverb(x, 0.24, 0.82), { rms: 0.13, peak: 0.89, fadeOut: 1.2 }), false);

// Interface : « tic » de défilement et petit son de changement d'onglet
x = track(0.09); wood(x, 0.001, { pitch: 2.4, amp: 0.35, body: 0.25 });
save('tick.wav', master(x, { peak: 0.35, fadeOut: 0.02 }));
x = track(0.45); wood(x, 0.001, { pitch: 1.8, amp: 0.4, body: 0.4 }); piano(x, 0.012, 0.18, 96, 0.35);
save('tab.wav', master(reverb(x, 0.15, 0.4), { peak: 0.45, fadeOut: 0.15 }));
