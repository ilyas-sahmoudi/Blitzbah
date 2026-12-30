import { useSyncExternalStore } from 'react';

// Thème de l'interface, gardé sur cet appareil.
export const THEMES = [
  { id: 'noir', name: 'Noir mat', colors: ['#0a0a0a', '#3a3a3a'] },
  { id: 'or', name: 'Or', colors: ['#f3c74f', '#9c7215'] },
  { id: 'argent', name: 'Argent', colors: ['#dfe3ea', '#6f7682'] },
  { id: 'rose', name: 'Rose', colors: ['#e8649a', '#ffc8dd'] },
  { id: 'bleu', name: 'Bleu roi', colors: ['#4169e1', '#c9d7ff'] },
] as const;
export type ThemeId = (typeof THEMES)[number]['id'];

const KEY = 'shmd.theme';
const isTheme = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);
// Thème par défaut : l'or. Un ancien thème (violet, mauve) ou une valeur inconnue revient aussi à l'or.
export const DEFAULT_THEME: ThemeId = 'or';
let current: ThemeId = (() => { try { const v = localStorage.getItem(KEY); return isTheme(v) ? v : DEFAULT_THEME; } catch { return DEFAULT_THEME; } })();
const listeners = new Set<() => void>();
const applyTheme = () => {
  document.documentElement.dataset.theme = current;
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg-1').trim() || '#0a0a0c');
};
applyTheme();

export function setTheme(t: ThemeId) {
  current = t;
  try { localStorage.setItem(KEY, t); } catch { /* rien */ }
  applyTheme();
  listeners.forEach((l) => l());
}
export const useTheme = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
