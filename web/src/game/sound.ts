import { useEffect, useRef, useSyncExternalStore } from 'react';
import { duckMusic } from './musicEngine';

// Sons du jeu (public/sounds, fabriqués par tools/audio) : joués par WebAudio pour partir sans retard.
const FILES = {
  move: '/sounds/move.wav', capture: '/sounds/capture.wav', check: '/sounds/check.wav',
  win: '/sounds/victory.mp3', loss: '/sounds/defeat.wav', draw: '/sounds/draw.wav',
  tick: '/sounds/tick.wav', tab: '/sounds/tab.wav',
} as const;
export type Sound = keyof typeof FILES;
export type Outcome = 'win' | 'loss' | 'draw' | null;

const KEY = 'shmd.sound';
let on = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;
const buffers = new Map<Sound, Promise<AudioBuffer | null>>();
let song: { node: AudioBufferSourceNode; gain: GainNode } | null = null;
let songId = 0;

function audio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}
function load(kind: Sound): Promise<AudioBuffer | null> {
  const c = audio();
  if (!c) return Promise.resolve(null);
  let b = buffers.get(kind);
  if (!b) {
    b = fetch(FILES[kind]).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
      .then((a) => c.decodeAudioData(a)).catch(() => { buffers.delete(kind); return null; });
    buffers.set(kind, b);
  }
  return b;
}

async function start(kind: Sound, volume: number) {
  const buffer = await load(kind);
  if (!buffer || !ctx || !on) return null;
  const node = ctx.createBufferSource(), gain = ctx.createGain();
  node.buffer = buffer;
  gain.gain.value = volume;
  node.connect(gain).connect(ctx.destination);
  node.start();
  return { node, gain };
}

export function play(kind: 'move' | 'capture' | 'check') {
  if (on) start(kind, 0.9);
}

// Sons de l'interface : un « tic » en faisant défiler, un petit son en changeant d'onglet.
let lastUi = 0;
export function ui(kind: 'tick' | 'tab') {
  const now = performance.now();
  if (!on || now - lastUi < (kind === 'tick' ? 90 : 40)) return;
  lastUi = now;
  start(kind, kind === 'tick' ? 0.35 : 0.6);
}

// Un « tic » tous les 160 pixels de défilement de la page.
export function useScrollTicks() {
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      if (Math.abs(window.scrollY - last) >= 160) { last = window.scrollY; ui('tick'); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
}

// Musique de fin : la musique de fond se tait pendant ce temps.
export async function playEnd(kind: 'win' | 'loss' | 'draw') {
  stopEnd();
  if (!on) return;
  const id = ++songId;
  duckMusic(true);
  const s = await start(kind, kind === 'win' ? 0.8 : 0.7);
  if (id !== songId) { s?.node.stop(); return; }     // la partie a déjà été quittée
  if (!s) { duckMusic(false); return; }
  song = s;
  s.node.onended = () => { if (song === s) { song = null; duckMusic(false); } };
}
export function stopEnd() {
  songId++;
  if (song && ctx) {
    const { node, gain } = song;
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    node.stop(ctx.currentTime + 0.6);
    song = null;
  }
  duckMusic(false);
}

export function useSound() {
  const enabled = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => on);
  const toggle = () => {
    on = !on;
    if (!on) stopEnd();
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* navigation privée */ }
    listeners.forEach((l) => l());
    if (on) play('move');
  };
  return { enabled, toggle };
}

export const soundOf = (san: string): 'move' | 'capture' | 'check' =>
  (san.includes('+') ? 'check' : san.includes('x') ? 'capture' : 'move');

// Un son à chaque nouveau coup, puis la musique de fin (seulement si on a vu la partie se terminer).
export function useGameSounds(san: string[] | undefined, outcome: Outcome) {
  const seen = useRef<number | null>(null);
  const live = useRef(false);
  const count = san?.length;
  const ready = count !== undefined;
  useEffect(() => { (['move', 'capture', 'check'] as const).forEach(load); return stopEnd; }, []);
  useEffect(() => {
    if (count === undefined) return;
    if (seen.current !== null && count > seen.current) play(soundOf(san![count - 1]));
    seen.current = count;
  }, [count]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ready) return;
    if (!outcome) { live.current = true; load('win'); stopEnd(); return; }
    if (!live.current) return;
    const id = setTimeout(() => playEnd(outcome), 450);
    return () => clearTimeout(id);
  }, [outcome, ready]);
}

export function SoundLabel(enabled: boolean) { return enabled ? '🔊 Sons' : '🔇 Sons'; }

// Son de l'intro, fabriqué ici (pas de fichier), calé sur l'animation (components/Intro.css) :
// un souffle qui monte pendant que l'écusson apparaît, un « choc » grave quand le cavalier se pose,
// un accord brillant avec le reflet, puis un petit scintillement avec le second reflet.
export const INTRO_TIMES = { land: 2.3, chord: 2.5, spark: 3.75 };

export async function introSoundReady(): Promise<boolean> {
  if (!on) return false;
  const c = audio();
  if (!c) return false;
  if (c.state !== 'running') await Promise.race([c.resume().catch(() => {}), new Promise((r) => setTimeout(r, 200))]);
  return c.state === 'running';
}

// `from` saute le début (après un clic, on n'entend que l'accord). Renvoie de quoi éteindre le son.
export function introSound(from = 0): () => void {
  const c = on ? audio() : null;
  if (!c) return () => {};
  const out = c.createGain();
  out.gain.value = 0.55;
  out.connect(c.destination);
  const end = scheduleIntro(c, out, from);
  setTimeout(() => { try { out.disconnect(); } catch { /* déjà fini */ } }, (end - c.currentTime + 1) * 1000);
  return () => { out.gain.setTargetAtTime(0, c.currentTime, 0.15); };
}

// Programme les sons de l'intro sur `dest`. Utilisable aussi hors ligne (OfflineAudioContext) pour l'aperçu vidéo.
export function scheduleIntro(c: BaseAudioContext, dest: AudioNode, from = 0): number {
  const { land, chord, spark } = INTRO_TIMES;
  const now = c.currentTime;
  const t0 = now + 0.03 - from;
  // écho léger pour faire briller l'accord
  const echo = c.createDelay(); echo.delayTime.value = 0.17;
  const fb = c.createGain(); fb.gain.value = 0.28;
  const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3200;
  echo.connect(tone).connect(fb).connect(echo); tone.connect(dest);

  if (t0 + land - 0.1 > now) {   // souffle qui monte jusqu'au choc
    const a = Math.max(now, t0), b = t0 + land + 0.05;
    const noise = c.createBuffer(1, Math.ceil(c.sampleRate * (b - a + 0.1)), c.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = noise;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(220, a); bp.frequency.exponentialRampToValueAtTime(2800, t0 + land);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.06, t0 + land * 0.45);
    g.gain.exponentialRampToValueAtTime(0.24, t0 + land - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, b);
    src.connect(bp).connect(g).connect(dest);
    src.start(a); src.stop(b + 0.05);
  }
  if (t0 + land > now - 0.05) {   // choc du cavalier
    const at = Math.max(now, t0 + land);
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(48, at + 0.32);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.7, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
    o.connect(g).connect(dest); o.start(at); o.stop(at + 0.45);
  }
  // accord (ré majeur, en arpège rapide)
  const start = Math.max(now, t0 + chord);
  [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
    const at = start + i * 0.055;
    for (const type of ['triangle', 'sine'] as const) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = type === 'sine' ? f * 2 : f;
      const peak = (type === 'sine' ? 0.035 : 0.11) * (i === 4 ? 0.7 : 1);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.7);
      o.connect(g); g.connect(dest); g.connect(echo);
      o.start(at); o.stop(at + 1.75);
    }
  });
  // scintillement du second reflet (seulement si l'intro va jusqu'au bout)
  const sp = t0 + spark;
  if (from === 0 && sp > now) [1760, 2217.46, 2637.02].forEach((f, i) => {
    const at = sp + i * 0.07, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.045, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
    o.connect(g); g.connect(dest); g.connect(echo); o.start(at); o.stop(at + 0.95);
  });
  return Math.max(start, sp) + 2.5;
}
