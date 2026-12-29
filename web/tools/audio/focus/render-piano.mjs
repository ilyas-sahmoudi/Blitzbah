import { readFileSync, writeFileSync } from 'node:fs';
import { piano, track } from '../synth.mjs';
const score = JSON.parse(readFileSync('score.json', 'utf8'));
for (const [name, s] of Object.entries(score)) {
  const x = track(s.dur);
  for (const [t, d, m, v] of s.notes) piano(x, t, d, m, v);
  const buf = new Float32Array(x.l.length * 2);
  for (let i = 0; i < x.l.length; i++) { buf[2 * i] = x.l[i]; buf[2 * i + 1] = x.r[i]; }
  writeFileSync(`piano_${name}.f32`, Buffer.from(buf.buffer));
  console.log(name, 'ok');
}
