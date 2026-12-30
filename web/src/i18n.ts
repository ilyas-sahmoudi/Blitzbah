import { useSyncExternalStore } from 'react';

// Langues du site : français (texte d'origine), anglais, darija (lettres arabes, de droite à gauche).
// Les textes français du site servent de clés. Deux façons de traduire :
//  - t('Texte {x}', { x }) dans le code, pour les phrases construites (coach, messages) ;
//  - le traducteur de page : il remplace les textes affichés (et placeholder, title, aria-label)
//    par leur traduction, les nombres étant remplacés par {0}, {1}… pour retrouver la clé.
export type Lang = 'fr' | 'en' | 'ar';
export const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: 'fr', label: 'Français', short: 'FR' },
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'ar', label: 'الدارجة', short: 'دارجة' },
];
const KEY = 'shmd.lang';

type Dict = Record<string, string>;
const dicts: Partial<Record<Lang, Dict>> = {};
const loaders: Record<Exclude<Lang, 'fr'>, () => Promise<{ default: Dict }>> = {
  en: () => import('./i18n/en.json'),
  ar: () => import('./i18n/ar.json'),
};

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY) as Lang | null;
    if (saved && LANGS.some((l) => l.id === saved)) return saved;
  } catch { /* stockage indisponible */ }
  const nav = (navigator.language || '').toLowerCase();
  return nav.startsWith('ar') ? 'ar' : nav.startsWith('fr') ? 'fr' : nav.startsWith('en') ? 'en' : 'fr';
}

let lang: Lang = initialLang();
const listeners = new Set<() => void>();
export const getLang = () => lang;
export function useLang() {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => lang);
}

// Clé d'un texte : espaces normalisés, nombres remplacés par {0}, {1}…
function keyOf(text: string): { key: string; nums: string[] } {
  const nums: string[] = [];
  const key = text.replace(/\s+/g, ' ').trim().replace(/\d+(?:[.,\u202f\u00a0 ]\d{3})*(?:[.,]\d+)?/g, (n) => `{${nums.push(n) - 1}}`);
  return { key, nums };
}
// Nombres remis dans la traduction. « 2 000 » écrit avec une espace normale se lirait « 000 2 »
// en arabe (de droite à gauche) : on y met une espace fine insécable, qui garde le nombre d'un bloc.
// En anglais, les milliers s'écrivent avec une virgule : « 2,000 ».
function fixNumber(n: string): string {
  const sep = lang === 'ar' ? '\u202f' : lang === 'en' ? ',' : null;
  return sep ? n.replace(/(\d)[\u202f\u00a0 ](?=\d{3}(?!\d))/g, `$1${sep}`) : n;
}
const fill = (s: string, nums: string[]) => s.replace(/\{(\d+)\}/g, (_, i) => fixNumber(nums[Number(i)] ?? ''));

// Traduction d'un texte affiché ; null s'il n'y a rien à traduire
function translateText(text: string): string | null {
  const d = dicts[lang];
  if (!d) return null;
  const { key, nums } = keyOf(text);
  if (!key || !/[\p{L}]/u.test(key)) return null;
  const hit = d[key];
  if (hit !== undefined) return fill(hit, nums);
  // emoji ou symbole devant (« 💡 Indice », « 🥇 Trophée… ») : on traduit la suite
  const pre = text.match(/^\s*([\p{Extended_Pictographic}\p{S}\uFE0F\u200D←→↶↻⇅↗✦✕✓½⚑⚡]+\s*)(.+)$/u);
  if (pre) {
    const rest = translateText(pre[2]);
    if (rest !== null) return pre[1] + rest;
  }
  // morceaux séparés par « · » ou « — » : chacun peut être traduit seul
  for (const sep of [' · ', ' — ', ' : ']) {
    if (key.includes(sep)) {
      const parts = text.split(sep.trim() === ':' ? ' : ' : sep);
      if (parts.length < 2) continue;
      const out = parts.map((p) => translateText(p) ?? p.trim());
      if (out.some((o, i) => o !== parts[i].trim())) return out.join(sep);
    }
  }
  return null;
}

// Pour le code : t('Bonjour {name}', { name })
export function t(fr: string, vars: Record<string, string | number> = {}) {
  const d = dicts[lang];
  const tpl = (lang !== 'fr' && d?.[fr]) || fr;
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

// ---------- Traducteur de la page ----------
const ATTRS = ['placeholder', 'title', 'aria-label'];
const textSrc = new WeakMap<Text, { src: string; out: string }>();
const SKIP = 'script, style, textarea, input, [translate="no"], .notranslate';

function translateNode(node: Text) {
  const parent = node.parentElement;
  if (!parent || parent.closest(SKIP)) return;
  const known = textSrc.get(node);
  // React a écrit un nouveau texte (en français) : c'est la nouvelle source
  const src = known && node.data === known.out ? known.src : node.data;
  if (lang === 'fr') {
    if (known && node.data === known.out && known.src !== known.out) node.data = known.src;
    textSrc.set(node, { src, out: src });
    return;
  }
  const tr = translateText(src);
  const lead = src.match(/^\s*/)![0], trail = src.match(/\s*$/)![0];
  const out = tr === null ? src : lead + tr + trail;
  if (node.data !== out) node.data = out;
  textSrc.set(node, { src, out });
}

function translateAttrs(el: Element) {
  if (el.closest('[translate="no"], .notranslate')) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v === null) continue;
    const srcAttr = `data-i18n-${a}`;
    const stored = el.getAttribute(srcAttr);
    const out = el.getAttribute(`data-i18n-out-${a}`);
    const src = stored !== null && v === out ? stored : v;
    const tr = lang === 'fr' ? null : translateText(src);
    const next = tr ?? src;
    el.setAttribute(srcAttr, src);
    el.setAttribute(`data-i18n-out-${a}`, next);
    if (v !== next) el.setAttribute(a, next);
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { translateNode(root as Text); return; }
  if (!(root instanceof Element) && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (root instanceof Element) {
    if (root.matches('script, style')) return;
    translateAttrs(root);
  }
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) translateNode(n as Text);
    else translateAttrs(n as Element);
  }
}

let observer: MutationObserver | null = null;
function startObserver() {
  if (observer) return;
  observer = new MutationObserver((records) => {
    observer!.disconnect();          // nos propres changements ne doivent pas relancer l'observateur
    for (const r of records) {
      if (r.type === 'characterData') translateNode(r.target as Text);
      else if (r.type === 'attributes') translateAttrs(r.target as Element);
      else r.addedNodes.forEach(walk);
    }
    observe();
  });
  observe();
}
function observe() {
  observer!.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

function applyDocument() {
  document.documentElement.lang = lang === 'ar' ? 'ar-MA' : lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  if (observer) observer.disconnect();
  walk(document.body);
  startObserver();
  observe();
}

export async function setLang(next: Lang) {
  if (next !== 'fr' && !dicts[next]) dicts[next] = (await loaders[next]()).default;
  lang = next;
  try { localStorage.setItem(KEY, next); } catch { /* stockage indisponible */ }
  applyDocument();
  listeners.forEach((f) => f());
}

// Au démarrage : charger la langue choisie avant d'afficher la page
export async function initI18n() {
  if (lang !== 'fr') {
    try { dicts[lang] = (await loaders[lang]()).default; } catch { lang = 'fr'; }
  }
  const start = () => applyDocument();
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
}
