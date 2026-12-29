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
