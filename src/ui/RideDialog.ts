// The small popup of a taxi or bajaj: a map to put the pin on, and off it goes.

import { t } from '../i18n';
import type { P2 } from '../geo/geometry2d';
import type { SpotKind, Spots } from './BigMap';
import { farText } from './HUD';
import { formatRupiah } from '../game/utils';

/** The kinds of building to go straight to, in the order and with the names of the map legend. */
const KINDS: ReadonlyArray<[SpotKind, string]> = [
  ['famous', 'Tempat terkenal'], ['S', 'Stasiun'], ['T', 'Terminal bus'], ['H', 'Halte bus'], ['health', 'Rumah sakit / klinik'],
  ['school', 'Sekolah'], ['mosque', 'Masjid'], ['fuel', 'Pom bensin'], ['store', 'Minimarket'], ['clothes', 'Toko baju'], ['shoes', 'Toko sepatu'], ['barber', 'Barbershop'], ['workshop', 'Bengkel'],
];

/** The way to the pin: metres by car, null when no street leads there, undefined while it is looked for. */
/** `fare`: about what the ride costs, in rupiah; `rate`: the price of a kilometre. */
export type RideWay = { far: number; fare: number; rate: number } | null | undefined;

export class RideDialog {
  private $ = (id: string) => document.getElementById(id)!;
  private done: ((go: boolean) => void) | null = null;
  /** What the buttons show now, so they are only made again when that changes. */
  private shown = '';
  /** The spot put by one of them, and its kind: lit while the pin is still there. */
  private chosen: { kind: SpotKind; at: P2 } | null = null;

  /** `shut` hides the popup, after which `closed` is called. */
  constructor(private shut: () => void) {
    this.$('btn-ride-go').addEventListener('click', () => {
      const f = this.done;
      this.done = null;
      this.shut();
      f?.(true);
    });
    for (const id of ['btn-ride-no', 'btn-ride-close']) this.$(id).addEventListener('click', this.shut);
  }

  /** `done` tells whether to set off. */
  open(cab: string, done: (go: boolean) => void): void {
    this.done = done;
    this.chosen = null;
    this.shown = '';
    this.$('ride-title').textContent = t('Naik {x}, mau ke mana?', { x: cab });
  }

  /** What there is to say about the spot chosen so far. */
  show(pinned: boolean, way: RideWay): void {
    const note = this.$('ride-note');
    note.textContent = !pinned ? t('Ketuk peta buat pilih tujuan.') : way === undefined ? t('Cari jalan…') : way ? t('{x} lewat jalan, kira-kira {p} ({r}/km). Bayar pas turun.', { x: farText(way.far), p: formatRupiah(way.fare), r: formatRupiah(way.rate) }) : t('Nggak ada jalan mobil ke situ. Pilih tempat lain.');
    note.classList.toggle('short', pinned && way === null);
    (this.$('btn-ride-go') as HTMLButtonElement).disabled = !pinned || !way;
  }

  /**
   * A button for every kind of building with an icon within view of the map, as in its legend:
   * it puts the pin on the nearest one to `from` (the attendant), with `pick`.
   */
  spots(spots: Spots, pin: P2 | null, from: P2, pick: (p: P2) => void): void {
    if (this.chosen && this.chosen.at !== pin) this.chosen = null; // the pin was moved on the map
    const kinds = KINDS.filter(([k]) => spots.get(k)?.length);
    const key = kinds.map(([k]) => k).join() + '|' + (this.chosen?.kind ?? '');
    if (key === this.shown) return;
    this.shown = key;
    const box = this.$('ride-spots');
    box.replaceChildren();
    box.classList.toggle('hidden', !kinds.length);
    if (!kinds.length) return;
    const head = document.createElement('span');
    head.className = 'ride-spots-head';
    head.textContent = t('Antar ke yang terdekat:');
    box.append(head);
    const legend = [...document.querySelectorAll('.map-legend li')];
    for (const [kind, name] of kinds) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ride-spot' + (this.chosen?.kind === kind ? ' on' : '');
      // The same picture as in the legend of the big map.
      const li = legend.find((l) => [name, t(name)].includes(l.textContent!.replace(/\s+/g, ' ').trim()));
      const icon = li?.querySelector('svg')?.cloneNode(true) as SVGElement | undefined;
      if (icon) {
        icon.removeAttribute('class');
        icon.classList.add('ride-spot-icon');
        b.append(icon);
      }
      b.append(t(name));
      b.addEventListener('click', () => {
        // Whatever of that kind is in view now: the nearest to the attendant.
        const list = this.latest?.get(kind) ?? [];
        let best: P2 | null = null;
        for (const p of list) if (!best || Math.hypot(p.x - from.x, p.z - from.z) < Math.hypot(best.x - from.x, best.z - from.z)) best = p;
        if (!best) return;
        this.chosen = { kind, at: best };
        pick(best);
      });
      box.append(b);
    }
  }
  /** The places in view as last drawn, for the buttons to choose from. */
  private latest: Spots | null = null;
  keep(spots: Spots): void {
    this.latest = spots;
  }

  /** The popup has been closed, in whichever way. */
  closed(): void {
    const f = this.done;
    this.done = null;
    f?.(false);
  }
}
