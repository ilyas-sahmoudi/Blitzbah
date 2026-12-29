// Petit studio en JavaScript : piano, cordes, percussions et réverbération, sans aucun échantillon enregistré.
export const RATE = 44100;
const TAU = Math.PI * 2;
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export function track(seconds) {
  const n = Math.ceil(seconds * RATE);
  return { l: new Float32Array(n), r: new Float32Array(n) };
}

// Un partiel qui s'éteint : amp * exp(-t / decay), puis étouffé à la fin de la note.
function partial(out, start, freq, amp, decay, hold, release, attack, gl, gr) {
  if (freq > 11000 || amp < 1e-5) return;
  const life = Math.min(hold + release * 7, decay * 7);
  const s0 = Math.round(start * RATE), len = Math.min(Math.ceil(life * RATE), out.l.length - s0);
  if (s0 < 0 || len <= 0) return;
  const w = TAU * freq / RATE, k = 2 * Math.cos(w);
  let y1 = -Math.sin(w), y2 = -Math.sin(2 * w);        // oscillateur par récurrence : très rapide
  let env = amp;
  const d1 = Math.exp(-1 / (decay * RATE)), d2 = Math.exp(-1 / (release * RATE));
  const h = Math.round(hold * RATE), a = Math.max(1, Math.round(attack * RATE));
  for (let i = 0; i < len; i++) {
    const y = k * y1 - y2; y2 = y1; y1 = y;
    env *= i < h ? d1 : d1 * d2;
    const v = y * env * (i < a ? i / a : 1);
    out.l[s0 + i] += v * gl; out.r[s0 + i] += v * gr;
  }
}

// Piano : partiels légèrement faux (raideur de la corde), deux cordes par note, aigus plus courts.
export function piano(out, t, dur, midi, vel = 0.6) {
  const f = hz(midi), pan = (midi - 64) / 90;
  const gl = 0.72 - pan * 0.5, gr = 0.72 + pan * 0.5;
  const life = 5.5 * 2 ** ((52 - midi) / 17);
  const stiff = 0.00018 * 2 ** ((midi - 60) / 12);
  const dull = 0.42 - 0.24 * vel + Math.max(0, midi - 60) * 0.008;
  const gain = 0.24 * vel ** 1.5 * (midi < 48 ? 0.85 : 1);
  for (let n = 1; n <= 14; n++) {
    const fn = n * f * Math.sqrt(1 + stiff * n * n);
    // la corde est frappée au huitième de sa longueur
    const amp = gain * Math.abs(Math.sin(Math.PI * n / 8.3)) * 2.2 * Math.exp(-dull * (n - 1)) / n ** 0.45;
    const decay = life / (1 + 0.32 * (n - 1));
    partial(out, t, fn * 0.99975, amp * 0.55, decay, dur, 0.09, 0.003, gl, gr);
    partial(out, t, fn * 1.0003, amp * 0.45, decay * 1.5, dur, 0.09, 0.004, gr, gl);
  }
  noise(out, t, 0.02, 0.012 * vel, 900 + midi * 12, gl, gr);     // le feutre du marteau
}

// Cordes et cuivres doux, pour l'hymne de la victoire.
export function strings(out, t, dur, midi, vel = 0.4, bright = 0.35) {
  const f = hz(midi), s0 = Math.round(t * RATE), len = Math.min(Math.ceil((dur + 0.3) * RATE), out.l.length - s0);
  const nmax = Math.min(12, Math.floor(9000 / f));
  for (const [det, gl, gr] of [[0.997, 0.9, 0.35], [1.0035, 0.35, 0.9]]) {
    for (let n = 1; n <= nmax; n++) {
      const amp = 0.075 * vel * Math.exp(-(n - 1) * (0.6 - bright)) / n ** 0.6;
      const w = TAU * f * det * n / RATE;
      for (let i = 0; i < len; i++) {
        const s = i / RATE;
        const env = Math.min(1, s / 0.07) * (s > dur ? Math.exp(-(s - dur) / 0.07) : 1);
        const v = Math.sin(w * i + 0.004 * n * f * det / 60 * Math.sin(TAU * 5.2 * s) + n) * amp * env;
        out.l[s0 + i] += v * gl; out.r[s0 + i] += v * gr;
      }
    }
  }
}

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };

// Souffle bref filtré autour d'une fréquence.
export function noise(out, t, decay, amp, freq, gl = 1, gr = 1) {
  const s0 = Math.round(t * RATE), len = Math.min(Math.ceil(decay * 7 * RATE), out.l.length - s0);
  const f = 2 * Math.sin(Math.PI * Math.min(freq, 7000) / RATE);
  let low = 0, band = 0;
  for (let i = 0; i < len; i++) {
    low += f * band; band += f * (rnd() - low - 0.9 * band);
    const v = band * amp * Math.exp(-i / (decay * RATE)) * Math.min(1, i / 20);
    out.l[s0 + i] += v * gl; out.r[s0 + i] += v * gr;
  }
}

// Bois sur bois : quelques résonances très courtes et un claquement.
export function wood(out, t, { pitch = 1, amp = 0.5, body = 1 } = {}) {
  for (const [f, a, d] of [[185, 0.75 * body, 0.032], [410, 0.6, 0.022], [930, 0.42, 0.013], [1720, 0.26, 0.008], [2950, 0.13, 0.005]]) {
    partial(out, t, f * pitch, a * amp, d, 1, 0.05, 0.0006, 1, 1);
  }
  noise(out, t, 0.004, 0.9 * amp, 3200 * pitch);
}

export function timpani(out, t, midi, vel = 0.6) {
  const f = hz(midi);
  for (const [r, a, d] of [[1, 1, 0.55], [1.5, 0.5, 0.35], [1.98, 0.3, 0.25], [2.44, 0.16, 0.18]]) {
    partial(out, t, f * r, 0.3 * vel * a, d, 3, 0.1, 0.002, 0.8, 0.8);
  }
  noise(out, t, 0.03, 0.12 * vel, 320);
}

// Réverbération de Schroeder : huit peignes et quatre passe-tout par canal.
export function reverb(x, wet = 0.2, tail = 0.8) {
  const run = (input, shift) => {
    const out = new Float32Array(input.length);
    for (const base of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) {
      const buf = new Float32Array(base + shift); let p = 0, damp = 0;
      for (let i = 0; i < input.length; i++) {
        const y = buf[p]; damp = y * 0.65 + damp * 0.35;
        buf[p] = input[i] * 0.03 + damp * tail; p = (p + 1) % buf.length; out[i] += y;
      }
    }
    for (const base of [225, 556, 441, 341]) {
      const buf = new Float32Array(base + shift); let p = 0;
      for (let i = 0; i < out.length; i++) {
        const b = buf[p], y = b - out[i]; buf[p] = out[i] + b * 0.5; out[i] = y; p = (p + 1) % buf.length;
      }
    }
    return out;
  };
  const mono = new Float32Array(x.l.length);
  for (let i = 0; i < mono.length; i++) mono[i] = x.l[i] + x.r[i];
  const a = run(mono, 0), b = run(mono, 23);
  for (let i = 0; i < mono.length; i++) { x.l[i] += a[i] * wet * 4; x.r[i] += b[i] * wet * 4; }
  return x;
}

// Même volume perçu d'une piste à l'autre, sans jamais saturer, et fin en fondu.
export function master(x, { peak = 0.89, rms = 0, fadeOut = 0 } = {}) {
  let top = 0, sum = 0;
  for (let i = 0; i < x.l.length; i++) {
    top = Math.max(top, Math.abs(x.l[i]), Math.abs(x.r[i]));
    sum += (x.l[i] ** 2 + x.r[i] ** 2) / 2;
  }
  const level = Math.sqrt(sum / x.l.length);
  let g = rms ? rms / level : peak / top;
  const limit = g * top > peak;
  const f = Math.round(fadeOut * RATE);
  for (const c of [x.l, x.r]) for (let i = 0; i < c.length; i++) {
    let v = c[i] * g;
    if (limit) v = peak * Math.tanh(v / peak);          // les rares pointes sont arrondies
    const left = c.length - 1 - i;
    c[i] = f && left < f ? v * (left / f) : v;
  }
  return x;
}

export function wav(x, mono = false) {
  const n = x.l.length, ch = mono ? 1 : 2;
  const b = Buffer.alloc(44 + n * ch * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * ch * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(ch, 22); b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * ch * 2, 28); b.writeUInt16LE(ch * 2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * ch * 2, 40);
  const put = (v, o) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), o);
  for (let i = 0; i < n; i++) {
    if (mono) put((x.l[i] + x.r[i]) / 2, 44 + i * 2);
    else { put(x.l[i], 44 + i * 4); put(x.r[i], 46 + i * 4); }
  }
  return b;
}
