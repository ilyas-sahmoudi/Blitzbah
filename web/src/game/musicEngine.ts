import { useSyncExternalStore } from 'react';
import { loadPrefs, nextTrack, savePrefs, tracksOf, type Mood, type MusicPrefs, type Scene, type Track } from '../store/music';

// Un seul lecteur pour toute l'application : il change d'ambiance entre les menus et les parties.
export type MusicStatus = 'playing' | 'paused' | 'blocked' | 'missing';
interface State { prefs: MusicPrefs; scene: Scene; track: Track | null; status: MusicStatus }

let state: State = { prefs: loadPrefs(), scene: 'menu', track: null, status: 'paused' };
const listeners = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; listeners.forEach((l) => l()); };
const setPrefs = (p: Partial<MusicPrefs>) => { const prefs = { ...state.prefs, ...p }; savePrefs(prefs); set({ prefs }); };

let audio: HTMLAudioElement | null = null;
let ducked = false;
let timer = 0;
let failures = 0;
const lastOf: Partial<Record<Mood, string>> = {};       // on reprend la playlist là où elle en était

// Volume progressif, pour ne jamais surprendre.
function fadeTo(target: number, ms: number, then?: () => void) {
  clearInterval(timer);
  const a = audio;
  if (!a) return;
  const from = a.volume, start = performance.now();
  timer = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - start) / ms);
    a.volume = Math.min(1, Math.max(0, from + (target - from) * k));
    if (k === 1) { clearInterval(timer); then?.(); }
  }, 30);
}

function player() {
  if (audio) return audio;
  const a = new Audio();
  a.preload = 'none';
  a.addEventListener('ended', () => state.track && open(nextTrack(state.track.id)));
  a.addEventListener('playing', () => { failures = 0; set({ status: 'playing' }); });
  a.addEventListener('error', () => {
    if (!state.track || !a.getAttribute('src')) return;
    // un fichier manque : on essaie le suivant, sans tourner en rond
    if (++failures < tracksOf(state.track.mood).length) open(nextTrack(state.track.id));
    else set({ status: 'missing' });
  });
  return (audio = a);
}

function start() {
  const a = player();
  if (document.hidden || ducked) return;
  a.volume = 0;
  a.play().then(() => fadeTo(state.prefs.volume, 900)).catch((e: DOMException) => {
    if (e.name !== 'NotAllowedError') return;
    // le navigateur attend un premier geste : on repart tout seul à ce moment-là
    set({ status: 'blocked' });
    const again = () => {
      removeEventListener('pointerup', again); removeEventListener('keydown', again);
      if (state.status === 'blocked' && state.prefs.on) start();
    };
    addEventListener('pointerup', again); addEventListener('keydown', again);
  });
}

function open(track: Track) {
  const a = player();
  lastOf[track.mood] = track.id;
  clearInterval(timer);
  a.src = track.src;
  set({ track, status: 'paused' });
  if (state.prefs.on) start();
}

function openMood(mood: Mood) {
  if (state.track?.mood === mood) return;
  const list = tracksOf(mood);
  const track = list.find((t) => t.id === lastOf[mood]) ?? list[0];
  if (track) { failures = 0; open(track); }
}
function resume() { if (state.track && state.status !== 'playing') start(); }

export function setMusicScene(scene: Scene) { set({ scene }); openMood(state.prefs[scene]); }
export function chooseMood(mood: Mood) {
  setPrefs({ [state.scene]: mood, on: true });
  if (state.track?.mood === mood) resume(); else openMood(mood);
}
export function skipTrack(step: 1 | -1) {
  if (!state.track) return;
  setPrefs({ on: true });
  failures = 0;
  open(nextTrack(state.track.id, step));
}
export function setMusicVolume(volume: number) {
  setPrefs({ volume });
  if (audio && !ducked && state.status === 'playing') { clearInterval(timer); audio.volume = volume; }
}
export function toggleMusic() {
  if (state.status === 'playing') {
    setPrefs({ on: false });
    set({ status: 'paused' });
    fadeTo(0, 250, () => audio?.pause());
  } else { setPrefs({ on: true }); resume(); }
}

// Silence pendant la musique de fin de partie.
export function duckMusic(quiet: boolean) {
  if (ducked === quiet) return;
  ducked = quiet;
  if (!audio) return;
  if (quiet) fadeTo(0, 400, () => audio?.pause());
  else if (state.prefs.on && state.track && !document.hidden) audio.play().then(() => fadeTo(state.prefs.volume, 1200)).catch(() => {});
}

// Onglet caché (téléphone en veille, autre page) : on se tait, puis on reprend.
document.addEventListener('visibilitychange', () => {
  if (!audio || !state.prefs.on || !state.track) return;
  if (document.hidden) { clearInterval(timer); audio.pause(); set({ status: 'paused' }); } else if (!ducked) start();
});

export const useMusic = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
