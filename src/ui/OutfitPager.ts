// The attendant's outfit, chosen like an avatar: one picture to a page, swiped,
// dragged, or stepped through with the arrows. The page in the middle is the choice.
// A shoe shop shows its shoes in the same way.

import { ATTRIBUTE_LABELS, type Outfit, pictureOf, worn } from '../game/Character';
import { label, onLanguage, t } from '../i18n';
import { loadOutfit } from '../world/Gear';

/** This long without movement (ms), the pager has come to rest. */
const REST = 140;
const ARROW = { prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7' };

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  return el;
}

/** What the pager shows of its goods. */
export interface Goods<T> {
  title: string;
  prev: string;
  next: string;
  picture(o: T, hat: boolean): string;
  /** Under the name. */
  note?(o: T): string;
  /** At rest on one: time to fetch its model. */
  ready(o: T, hat: boolean): void;
}

const CLOTHES: Goods<Outfit> = {
  title: 'Kostum', prev: 'Kostum sebelumnya', next: 'Kostum berikutnya',
  picture: (o, hat) => pictureOf(o.id, hat),
  note: (o) => ATTRIBUTE_LABELS[o.attribute],
  ready: (o, hat) => void loadOutfit(worn({ outfit: o.id, hat }).look), // there by the time the shift starts
};

/** The pager of the outfits. */
export const outfitPager = (box: HTMLElement, onPick: (id: string, hat: boolean) => void): Pager<Outfit> => new Pager(box, CLOTHES, onPick);

export class Pager<T extends { id: string; label: string }> {
  private track = make('div', 'outfit-track');
  private name = make('strong', 'outfit-label');
  private attribute = make('small', 'outfit-attr');
  private outfits: readonly T[] = [];
  private pages: HTMLElement[] = [];
  private dots: HTMLElement[] = [];
  private dotRow = make('div', 'outfit-dots');
  private prev: HTMLButtonElement;
  private next: HTMLButtonElement;
  private at = -1;
  /** On the way to a page that was asked for: the ones passed by are not chosen. */
  private going = false;
  /** Width the pager was last lined up for; another one means it has yet to be. */
  private width = 0;
  private rest = 0;

  private stage = make('div', 'outfit-stage');
  /** The outfits, by id, worn without their hat. */
  private bare = new Set<string>();

  constructor(private box: HTMLElement, private goods: Goods<T>, private onPick: (id: string, hat: boolean) => void) {
    this.prev = this.arrow('prev', goods.prev, () => this.go(this.at - 1));
    this.next = this.arrow('next', goods.next, () => this.go(this.at + 1));
    this.track.tabIndex = 0;
    this.track.setAttribute('role', 'listbox');
    this.track.setAttribute('aria-orientation', 'horizontal');
    onLanguage(() => {
      this.track.setAttribute('aria-label', t(goods.title));
      this.nameAll();
    });

    const { stage } = this;
    stage.append(this.track, this.prev, this.next);
    const info = make('div', 'outfit-info');
    info.append(this.name, this.attribute);
    this.dotRow.setAttribute('aria-hidden', 'true');
    box.replaceChildren(stage, info, this.dotRow);

    this.track.addEventListener('scroll', () => this.onScroll());
    for (const e of ['touchstart', 'wheel'] as const) this.track.addEventListener(e, () => (this.going = false), { passive: true });
    this.track.addEventListener('keydown', (e) => this.onKey(e));
    this.wireDrag();
    // Opened, or the window changed: the chosen page back to the middle, without a slide.
    new ResizeObserver(() => {
      this.width = this.track.clientWidth;
      if (this.width) this.slide(false);
    }).observe(this.track);
  }

  private nameAll(): void {
    this.pages.forEach((p, i) => ((p.firstChild as HTMLImageElement).alt = t(this.outfits[i].label)));
  }

  /** For the vests: two small arrows beside the head take the hat off and put it on again, only of the one in the middle. */
  offerHats(): this {
    const turn = (): void => {
      const o = this.outfits[this.at];
      if (!this.bare.delete(o.id)) this.bare.add(o.id);
      (this.pages[this.at].firstChild as HTMLImageElement).src = this.picture(o);
      this.onPick(o.id, !this.bare.has(o.id));
      this.settleSoon();
    };
    const arrows = (['prev', 'next'] as const).map((side) => this.arrow(side, 'Pakai atau lepas topi', turn));
    arrows.forEach((b) => b.classList.add('hat'));
    this.stage.append(...arrows);
    return this;
  }

  private picture(o: T): string {
    return `./avatars/${this.goods.picture(o, !this.bare.has(o.id))}.webp`;
  }

  /** To choose from these, lined up at `outfit` with or without its `hat`, or at the first when it is not among them. */
  show(outfits: readonly T[], outfit = '', hat = true): void {
    this.bare = new Set(hat ? [] : [outfit]);
    this.outfits = outfits;
    this.pages = outfits.map((o, i) => {
      const page = make('div', 'outfit-page');
      page.id = `${this.box.id}-${o.id}`;
      page.setAttribute('role', 'option');
      const img = document.createElement('img');
      img.loading = 'lazy'; // nothing is fetched before the popup is opened
      img.decoding = 'async';
      img.draggable = false;
      img.src = this.picture(o);
      page.append(img);
      page.addEventListener('click', () => !this.dragged && this.go(i));
      return page;
    });
    this.nameAll();
    this.track.replaceChildren(...this.pages);
    this.dots = outfits.map(() => document.createElement('i'));
    this.dotRow.replaceChildren(...this.dots);
    this.at = -1;
    this.choose(Math.max(0, this.outfits.findIndex((o) => o.id === outfit)));
    this.slide(false);
    this.settle();
  }

  focus(): void {
    this.track.focus({ preventScroll: true });
  }

  private arrow(side: 'prev' | 'next', title: string, press: () => void): HTMLButtonElement {
    const b = make('button', `outfit-step ${side}`);
    b.type = 'button';
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ARROW[side]}"/></svg>`;
    onLanguage(() => b.setAttribute('aria-label', t(title)));
    b.addEventListener('click', press);
    return b;
  }

  private go(i: number): void {
    const to = Math.min(this.outfits.length - 1, Math.max(0, i));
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
    return Math.min(this.outfits.length - 1, Math.max(0, i));
  }

  private choose(i: number): void {
    if (i === this.at) return;
    this.at = i;
    const o = this.outfits[i];
    this.pages.forEach((p, n) => p.setAttribute('aria-selected', String(n === i)));
    this.dots.forEach((d, n) => d.classList.toggle('on', n === i));
    this.track.setAttribute('aria-activedescendant', this.pages[i].id);
    label(this.name, () => t(o.label));
    label(this.attribute, () => t(this.goods.note?.(o) ?? ''));
    this.prev.disabled = i === 0;
    this.next.disabled = i === this.outfits.length - 1;
    this.onPick(o.id, !this.bare.has(o.id));
  }

  private settleSoon(): void {
    clearTimeout(this.rest);
    this.rest = window.setTimeout(() => this.settle(), REST);
  }

  /** At rest: only now fetch the model, not those of all the outfits passed by. */
  private settle(): void {
    this.going = false;
    const o = this.outfits[this.at];
    this.goods.ready(o, !this.bare.has(o.id));
  }

  private onKey(e: KeyboardEvent): void {
    const to = { ArrowLeft: this.at - 1, ArrowRight: this.at + 1, Home: 0, End: this.outfits.length - 1 }[e.key];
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
