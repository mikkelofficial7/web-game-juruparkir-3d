// The game in Indonesian or English. The Indonesian text itself is the key:
// code writes `t('Lompat')`, and en.ts holds the English for it. A text without
// an entry (names, brands) is shown as it is. Signs painted in the street stay
// Indonesian: it is Jakarta in either language.

import { EN } from './en';

export type Lang = 'id' | 'en';

const KEY = 'pas.lang'; // shared with about-game.html
const TITLE = 'Dua Ribu Bang: Open World 3D Parking Master Simulator';

let lang: Lang = 'id';
const pick = (l: string | null): Lang | null => (l === 'id' || l === 'en' ? l : null);
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

export const language = (): Lang => lang;

/** `text` in the player's language, with every {name} filled in. */
export function t(text: string, fill?: Record<string, string | number>): string {
  const s = lang === 'en' ? EN[text] ?? text : text;
  return fill ? s.replace(/\{(\w+)\}/g, (all, k: string) => String(fill[k] ?? all)) : s;
}

/** The one text for anything that loads: "Memuat data 45%". `part` is 0..1. */
export const loadingText = (part: number): string => t('Memuat data {p}%', { p: Math.floor(Math.min(1, Math.max(0, part)) * 100 + 1e-6) });

const redo = new Set<() => void>();
/** Runs `f` now and again after every change of language. */
export function onLanguage(f: () => void): void {
  redo.add(f);
  f();
}

const labels = new Map<Element, () => string>();
/** Text of an element that lasts as long as the page; it follows the language. */
export function label(el: Element, text: () => string): void {
  labels.set(el, text);
  el.textContent = text();
}

/** The texts written in index.html, collected once. */
let page: Array<() => void> = [];
function collect(): void {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const own = n.nodeValue ?? '';
    const key = flat(own);
    if (!(key in EN) || n.parentElement?.closest('script, style')) continue;
    const node = n, before = /^\s*/.exec(own)![0], after = /\s*$/.exec(own)![0];
    page.push(() => (node.nodeValue = before + t(key) + after));
  }
  for (const attr of ['aria-label', 'placeholder']) {
    for (const el of document.querySelectorAll(`[${attr}]`)) {
      const key = el.getAttribute(attr)!;
      if (key in EN) page.push(() => el.setAttribute(attr, t(key)));
    }
  }
}

function apply(): void {
  document.documentElement.lang = lang;
  document.title = TITLE;
  for (const f of page) f();
  for (const [el, text] of labels) el.textContent = text();
  for (const f of redo) f();
}

export function setLanguage(l: Lang): void {
  lang = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* private window: it holds until the page closes */
  }
  // An address with ?lang= would bring the old choice back on a reload.
  const url = new URL(location.href);
  if (url.searchParams.has('lang')) {
    url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
  }
  apply();
}

/** The address (?lang=en), else the last choice, else Indonesian. */
export function startLanguage(): void {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* no storage */
  }
  collect();
  setTo(pick(new URLSearchParams(location.search).get('lang')), pick(saved));
}

function setTo(asked: Lang | null, saved: Lang | null): void {
  if (asked) return setLanguage(asked);
  lang = saved ?? 'id';
  if (lang !== 'id') apply();
}
