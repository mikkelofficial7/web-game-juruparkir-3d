// The attendant's outfit, chosen like an avatar: one picture to a page, swiped,
// dragged, or stepped through with the arrows. The page in the middle is the choice.

import { ATTRIBUTE_LABELS, OUTFIT_GROUPS, OUTFITS, outfitById } from '../game/Character';
import { label, onLanguage, t } from '../i18n';
import { loadModel } from '../world/Cast';

/** This long without movement (ms), the pager has come to rest. */
const REST = 140;
const ARROW = { prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7' };

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  return el;
}

export class OutfitPager {
  private track = make('div', 'outfit-track');
  private name = make('strong', 'outfit-label');
  private attribute = make('small', 'outfit-attr');
  private pages: HTMLElement[];
  private dots: HTMLElement[];
  private tabs: HTMLButtonElement[];
  private prev = this.arrow('prev', 'Kostum sebelumnya', -1);
  private next = this.arrow('next', 'Kostum berikutnya', 1);
  private at = -1;
  /** On the way to a page that was asked for: the ones passed by are not chosen. */
  private going = false;
  /** Width the pager was last lined up for; another one means it has yet to be. */
  private width = 0;
  private rest = 0;

  constructor(box: HTMLElement, outfit: string, private onPick: (id: string) => void) {
    this.tabs = OUTFIT_GROUPS.map((title, group) => {
      const b = make('button', 'outfit-tab');
      b.type = 'button';
      label(b, () => t(title));
      b.addEventListener('click', () => OUTFITS[this.at].group !== group && this.go(OUTFITS.findIndex((o) => o.group === group)));
      return b;
    });
    const bar = make('div', 'outfit-tabs');
    bar.setAttribute('role', 'group');
    bar.append(...this.tabs);

    this.pages = OUTFITS.map((o, i) => {
      const page = make('div', 'outfit-page');
      page.id = `outfit-${o.id}`;
      page.setAttribute('role', 'option');
      const img = document.createElement('img');
      img.loading = 'lazy'; // nothing is fetched before the popup is opened
      img.decoding = 'async';
      img.draggable = false;
      img.src = `./avatars/${o.id}.webp`;
      onLanguage(() => (img.alt = t(o.label)));
      page.append(img);
      page.addEventListener('click', () => !this.dragged && this.go(i));
      return page;
    });
    this.track.tabIndex = 0;
    this.track.setAttribute('role', 'listbox');
    this.track.setAttribute('aria-orientation', 'horizontal');
    this.track.append(...this.pages);
    onLanguage(() => {
      bar.setAttribute('aria-label', t('Kostum'));
      this.track.setAttribute('aria-label', t('Kostum'));
    });

    const stage = make('div', 'outfit-stage');
    stage.append(this.track, this.prev, this.next);
    const info = make('div', 'outfit-info');
    info.append(this.name, this.attribute);
    const dots = make('div', 'outfit-dots');
    dots.setAttribute('aria-hidden', 'true');
    this.dots = OUTFITS.map(() => document.createElement('i'));
    dots.append(...this.dots);
    box.replaceChildren(bar, stage, info, dots);

    this.track.addEventListener('scroll', () => this.onScroll());
    for (const e of ['touchstart', 'wheel'] as const) this.track.addEventListener(e, () => (this.going = false), { passive: true });
    this.track.addEventListener('keydown', (e) => this.onKey(e));
    this.wireDrag();
    // Opened, or the window changed: the chosen page back to the middle, without a slide.
    new ResizeObserver(() => {
      this.width = this.track.clientWidth;
      if (this.width) this.slide(false);
    }).observe(this.track);
    this.choose(Math.max(0, OUTFITS.indexOf(outfitById(outfit))));
    this.settle();
  }

  private arrow(side: 'prev' | 'next', title: string, step: number): HTMLButtonElement {
    const b = make('button', `outfit-step ${side}`);
    b.type = 'button';
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ARROW[side]}"/></svg>`;
    onLanguage(() => b.setAttribute('aria-label', t(title)));
    b.addEventListener('click', () => this.go(this.at + step));
    return b;
  }

  private go(i: number): void {
    const to = Math.min(OUTFITS.length - 1, Math.max(0, i));
    this.choose(to);
    this.going = true;
    this.slide(true);
    this.settleSoon();
  }

  private slide(smooth: boolean): void {
    const page = this.pages[0].offsetWidth;
    const calm = document.body.classList.contains('reduced-motion');
    this.track.scrollTo({ left: this.at * page, behavior: smooth && !calm ? 'smooth' : 'instant' });
  }

  private onScroll(): void {
    // A new width moves the pages by itself; that is not a choice.
    if (!this.width || this.track.clientWidth !== this.width) return;
    if (!this.going) this.choose(this.nearest());
    this.settleSoon();
  }

  private nearest(): number {
    const i = Math.round(this.track.scrollLeft / this.pages[0].offsetWidth);
    return Math.min(OUTFITS.length - 1, Math.max(0, i));
  }

  private choose(i: number): void {
    if (i === this.at) return;
    this.at = i;
    const o = OUTFITS[i];
    this.pages.forEach((p, n) => p.setAttribute('aria-selected', String(n === i)));
    this.dots.forEach((d, n) => d.classList.toggle('on', n === i));
    this.tabs.forEach((b, n) => b.setAttribute('aria-pressed', String(n === o.group)));
    this.track.setAttribute('aria-activedescendant', this.pages[i].id);
    label(this.name, () => t(o.label));
    label(this.attribute, () => t(ATTRIBUTE_LABELS[o.attribute]));
    this.prev.disabled = i === 0;
    this.next.disabled = i === OUTFITS.length - 1;
    this.onPick(o.id);
  }

  private settleSoon(): void {
    clearTimeout(this.rest);
    this.rest = window.setTimeout(() => this.settle(), REST);
  }

  /** At rest: only now fetch the model, not those of all the outfits passed by. */
  private settle(): void {
    this.going = false;
    void loadModel(OUTFITS[this.at].look.model!); // ready by the time the shift starts
  }

  private onKey(e: KeyboardEvent): void {
    const to = { ArrowLeft: this.at - 1, ArrowRight: this.at + 1, Home: 0, End: OUTFITS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    this.go(to);
  }

  /** The press moved the pages, so letting go is not a click on one. */
  private dragged = false;

  /** A finger scrolls by itself; a mouse has to be helped. */
  private wireDrag(): void {
    let from: { x: number; left: number; at: number } | null = null;
    this.track.addEventListener('pointerdown', (e) => {
      this.dragged = false;
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      from = { x: e.clientX, left: this.track.scrollLeft, at: this.at };
    });
    window.addEventListener('pointermove', (e) => {
      if (!from) return;
      const dx = e.clientX - from.x;
      if (!this.dragged && Math.abs(dx) < 5) return;
      this.dragged = true;
      this.going = false;
      this.track.classList.add('dragging');
      this.track.scrollLeft = from.left - dx;
    });
    const drop = (e: PointerEvent): void => {
      if (!from) return;
      const { x, at } = from;
      from = null;
      if (!this.dragged) return;
      // A short pull is enough for the next page.
      const near = this.nearest(), dx = e.clientX - x;
      this.go(near === at && Math.abs(dx) > 30 ? at - Math.sign(dx) : near);
      this.track.classList.remove('dragging');
    };
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
  }
}
