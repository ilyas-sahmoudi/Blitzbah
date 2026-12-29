import { useSyncExternalStore } from 'react';

// Thème de l'interface, gardé sur cet appareil.
export const THEMES = [
  { id: 'violet', name: 'Violet', colors: ['#8b3dff', '#f5c542'] },
  { id: 'mauve', name: 'Mauve', colors: ['#b45fd8', '#f5c542'] },
  { id: 'noir', name: 'Noir', colors: ['#17171d', '#f5c542'] },
  { id: 'or', name: 'Or', colors: ['#b97f17', '#ffd56a'] },
  { id: 'argent', name: 'Argent', colors: ['#7f8ca5', '#e4e9f2'] },
  { id: 'rose', name: 'Rose', colors: ['#ff4fa3', '#ffd6ea'] },
] as const;
export type ThemeId = (typeof THEMES)[number]['id'];

const KEY = 'shmd.theme';
let current: ThemeId = (() => { try { return (localStorage.getItem(KEY) as ThemeId) || 'violet'; } catch { return 'violet'; } })();
const listeners = new Set<() => void>();
const applyTheme = () => {
  document.documentElement.dataset.theme = current;
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg-1').trim() || '#140a2a');
};
applyTheme();

export function setTheme(t: ThemeId) {
  current = t;
  try { localStorage.setItem(KEY, t); } catch { /* rien */ }
  applyTheme();
  listeners.forEach((l) => l());
}
export const useTheme = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
