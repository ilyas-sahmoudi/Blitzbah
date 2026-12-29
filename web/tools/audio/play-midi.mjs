// Joue une partition MIDI avec le piano de synth.mjs.
// Usage : node play-midi.mjs partition.mid sortie.wav [--pedal secondes] [--speed 1] [--max secondes] [--info]
import { readFileSync, writeFileSync } from 'node:fs';
import { master, piano, reverb, track, wav } from './synth.mjs';

export function readMidi(b) {
  if (b.toString('latin1', 0, 4) !== 'MThd') throw new Error('Pas un fichier MIDI');
  const ntrk = b.readUInt16BE(10), div = b.readUInt16BE(12);
  let p = 8 + b.readUInt32BE(4);
  const events = [];
  for (let k = 0; k < ntrk; k++) {
    const end = p + 8 + b.readUInt32BE(p + 4);
    p += 8;
    let tick = 0, status = 0;
    const num = () => { let v = 0, c; do { c = b[p++]; v = v * 128 + (c & 127); } while (c & 128); return v; };
    while (p < end) {
      tick += num();
      if (b[p] & 128) status = b[p++];
      if (status === 0xff) {
        const type = b[p++], len = num();
        if (type === 0x51) events.push({ tick, tempo: b.readUIntBE(p, 3) });
        p += len;
      } else if (status >= 0xf0) p += num();
      else {
        const kind = status >> 4, a = b[p++], v = kind === 12 || kind === 13 ? 0 : b[p++], ch = k * 16 + (status & 15);
        if (kind === 9 && v > 0) events.push({ tick, on: a, vel: v, ch });
        else if (kind === 8 || kind === 9) events.push({ tick, off: a, ch });
      }
    }
    p = end;
  }
  const rank = (e) => (e.tempo ? 0 : e.off !== undefined ? 1 : 2);
  events.sort((x, y) => x.tick - y.tick || rank(x) - rank(y));
  let sec = 0, last = 0, us = 500000;
  const held = new Map(), notes = [];
  for (const e of events) {
    sec += (e.tick - last) * us / div / 1e6; last = e.tick;
    if (e.tempo) { us = e.tempo; continue; }
    const key = e.ch * 128 + (e.on ?? e.off);
    const n = held.get(key);
    if (n) { n.dur = sec - n.t; held.delete(key); }
    if (e.on !== undefined) { const m = { t: sec, dur: 0.2, midi: e.on, vel: e.vel }; held.set(key, m); notes.push(m); }
  }
  return notes;
}

const [file, out, ...rest] = process.argv.slice(2);
const opt = (k, d) => (rest.includes('--' + k) ? Number(rest[rest.indexOf('--' + k) + 1]) : d);
const pedal = opt('pedal', 0.25), speed = opt('speed', 1), max = opt('max', 330);

let notes = readMidi(readFileSync(file)).map((n) => ({ ...n, t: n.t / speed, dur: n.dur / speed }));
const t0 = Math.min(...notes.map((n) => n.t));
notes.forEach((n) => { n.t -= t0; });
// deux voix qui jouent la même touche au même moment : une seule corde
const strings = new Map();
notes = notes.filter((n) => {
  const key = n.midi + '@' + Math.round(n.t * 100), o = strings.get(key);
  if (o) { o.dur = Math.max(o.dur, n.dur); return false; }
  strings.set(key, n); return true;
});
const full = Math.max(...notes.map((n) => n.t + n.dur));
const vels = notes.map((n) => n.vel);
console.log(file.split(/[\\/]/).pop(), notes.length + ' notes', full.toFixed(0) + ' s', 'vel ' + Math.min(...vels) + '-' + Math.max(...vels),
  'touches ' + Math.min(...notes.map((n) => n.midi)) + '-' + Math.max(...notes.map((n) => n.midi)));
if (!rest.includes('--info')) {
  const cut = full > max;
  if (cut) notes = notes.filter((n) => n.t < max);
  // une même corde ne sonne qu'une fois à la fois
  const next = new Map();
  for (const n of [...notes].sort((a, b) => b.t - a.t)) { n.again = next.get(n.midi) ?? Infinity; next.set(n.midi, n.t); }
  const onsets = new Map();
  notes.forEach((n) => { const k = Math.round(n.t * 50); const o = onsets.get(k) ?? { hi: 0, lo: 200 }; o.hi = Math.max(o.hi, n.midi); o.lo = Math.min(o.lo, n.midi); onsets.set(k, o); });
  const x = track(Math.min(full, max) + 3);
  let seed = 11; const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 - 0.5; };
  const mean = vels.reduce((a, b) => a + b, 0) / vels.length;
  for (const n of notes) {
    const o = onsets.get(Math.round(n.t * 50));
    // le chant ressort, les voix du milieu restent en retrait, la phrase respire
    const voice = n.midi === o.hi && n.midi > 57 ? 1.14 : n.midi === o.lo ? 0.92 : 0.78;
    const breath = 1 + 0.07 * Math.sin(n.t / 2.9) + 0.05 * Math.sin(n.t / 7.3);
    const vel = Math.min(0.95, Math.max(0.16, 0.5 * (n.vel / mean) ** 0.8 * voice * breath + rnd() * 0.05));
    const dur = Math.max(0.06, Math.min(n.dur + pedal, n.again - n.t - 0.01));
    piano(x, Math.max(0, n.t + 0.02 + rnd() * 0.012), dur, n.midi, vel);
  }
  writeFileSync(out, wav(master(reverb(x, 0.2, 0.8), { rms: 0.085, peak: 0.85, fadeOut: cut ? 7 : 2 })));
}
