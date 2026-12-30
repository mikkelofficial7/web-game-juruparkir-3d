// The full map, opened with "Peta" in the Jeda popup: north up, drag to move,
// wheel or buttons to zoom, click to choose where to go. The game stands still behind it, so it is only
// drawn again when moved, zoomed or resized. The popup of a taxi or bajaj has a small one of its own.

import type { MapData, MarkKind } from '../geo/types';
import { farText } from './HUD';
import type { P2 } from '../geo/geometry2d';
import { type CityMark, arrow, asFuel, BIG_MARK, BLIP, burger, cityOf, dot, famousMark, goalPin, homeMark, jerrycan, LAND, onHomeMark, landmarksOf, type MapState, markAt, marksOf, mosque, mosquesOf, paintBorders, paintGround, sign, storeOf, TRANSIT_COLOUR } from './MapArt';

/** The buildings with an icon of their own on the map, as the legend names them. */
export type SpotKind = MarkKind | 'fuel' | 'mosque' | 'famous' | 'S' | 'T' | 'H';
/** Where each kind of them is, of those within view. */
export type Spots = ReadonlyMap<SpotKind, readonly P2[]>;

const MIN = 0.45; // CSS pixels per metre
const MAX = 6;
const START = 1.6;

export class BigMap {
  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private state: MapState | null = null;
  private mid: P2 = { x: 0, z: 0 };
  private scale = START;
  /** How far it goes, in metres east and south. */
  private box = [0, 0, 0, 0];
  /** What is drawn now: the loaded streets, and map-only sheets further out. */
  private maps: readonly MapData[] = [];
  /** Told after every drawing which buildings with an icon are in view, and where the pin is. */
  onSpots: ((spots: Spots, pin: P2 | null) => void) | null = null;

  /** On the canvas `id`, with the buttons `tools`-in, -out and -me. */
  constructor(private onPick: (p: P2 | null) => void, id = 'big-map', tools = 'map') {
    const c = (this.canvas = document.getElementById(id) as HTMLCanvasElement);
    this.g = c.getContext('2d')!;
    const held = new Map<number, { x: number; y: number }>(); // mouse button or fingers
    let tap: { x: number; y: number } | null = null; // pressed, and not dragged so far
    c.addEventListener('pointerdown', (e) => {
      held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      tap = held.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      const was = held.get(e.pointerId);
      if (!was) return;
      const now = { x: e.clientX, y: e.clientY };
      if (tap && Math.hypot(now.x - tap.x, now.y - tap.y) < 7) return; // a finger is never quite still
      tap = null;
      held.set(e.pointerId, now);
      const d = this.toMap((was.x - now.x) / held.size, (was.y - now.y) / held.size);
      this.moveTo(this.mid.x + d.x, this.mid.z + d.z);
      const other = [...held].find(([id]) => id !== e.pointerId)?.[1];
      if (!other) return;
      // Two fingers: spread to zoom in, pinch to zoom out, around the point between them.
      const r = c.getBoundingClientRect();
      const by = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y));
      this.zoom(by, (now.x + other.x) / 2 - r.left - r.width / 2, (now.y + other.y) / 2 - r.top - r.height / 2);
    });
    c.addEventListener('pointerup', (e) => {
      const r = c.getBoundingClientRect();
      if (tap && held.size === 1) this.pick(tap.x - r.left - r.width / 2, tap.y - r.top - r.height / 2);
      tap = null;
      held.delete(e.pointerId);
    });
    c.addEventListener('pointercancel', (e) => {
      tap = null;
      held.delete(e.pointerId);
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      this.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    }, { passive: false });
    c.addEventListener('keydown', (e) => {
      const step = ({ ArrowUp: [0, -60], ArrowDown: [0, 60], ArrowLeft: [-60, 0], ArrowRight: [60, 0] } as Record<string, [number, number]>)[e.key];
      if (e.key === 'Enter') return this.pick(0, 0);
      if (!step) return;
      e.preventDefault();
      const d = this.toMap(...step);
      this.moveTo(this.mid.x + d.x, this.mid.z + d.z);
    });
    document.getElementById(`${tools}-in`)!.addEventListener('click', () => this.zoom(1.5));
    document.getElementById(`${tools}-out`)!.addEventListener('click', () => this.zoom(1 / 1.5));
    document.getElementById(`${tools}-me`)!.addEventListener('click', () => this.state && this.moveTo(this.state.at.x, this.state.at.z));
    new ResizeObserver(() => (this.state ? this.moveTo(this.mid.x, this.mid.z) : this.draw())).observe(c);
    onHomeMark(() => this.redraw());
  }

  /** Show this moment of the game, centred on the attendant. */
  show(state: MapState): void {
    this.state = state;
    this.scale = START;
    // As far as the five cities go, and wherever the attendant is.
    const all = [state.at, ...state.borders.flat()].map((p) => this.compass(p));
    this.box = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.z)), Math.max(...all.map((p) => p.x)), Math.max(...all.map((p) => p.z))];
    this.moveTo(state.at.x, state.at.z);
  }

  /** Screen offset (CSS pixels, y down) to metres on the map. */
  private toMap(dx: number, dy: number): P2 {
    const n = this.state?.north ?? { x: 0, z: -1 };
    // Up the screen is north, right is east.
    return { x: (-n.z * dx - n.x * dy) / this.scale, z: (n.x * dx - n.z * dy) / this.scale };
  }

  /** Metres east (x) and south (z) of a place on the map; `back` undoes it. */
  private compass(p: P2): P2 {
    const n = this.state!.north;
    return { x: -n.z * p.x + n.x * p.z, z: -n.x * p.x - n.z * p.z };
  }
  private back(p: P2): P2 {
    const n = this.state!.north;
    return { x: -n.z * p.x - n.x * p.z, z: n.x * p.x - n.z * p.z };
  }

  /** Centre the view, never outside Jakarta. */
  private moveTo(x: number, z: number): void {
    const [x0, z0, x1, z1] = this.box, c = this.compass({ x, z });
    this.mid = this.back({ x: Math.max(x0, Math.min(x1, c.x)), z: Math.max(z0, Math.min(z1, c.z)) });
    this.draw();
  }

  /** Zoom, keeping the point under (dx, dy) from the middle where it is. */
  private zoom(by: number, dx = 0, dy = 0): void {
    const a = this.toMap(dx, dy);
    this.scale = Math.max(MIN, Math.min(MAX, this.scale * by));
    const b = this.toMap(dx, dy);
    this.moveTo(this.mid.x + a.x - b.x, this.mid.z + a.z - b.z);
  }

  private draw(): void {
    const { canvas: c, g, state: s } = this;
    const w = c.clientWidth, h = c.clientHeight;
    if (!s || !w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const n = s.north;
    const k = this.scale * dpr;
    const cx = c.width / 2, cy = c.height / 2;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = LAND;
    g.fillRect(0, 0, c.width, c.height);
    g.setTransform(-n.z * k, -n.x * k, n.x * k, -n.z * k, cx, cy);
    g.translate(-this.mid.x, -this.mid.z);
    const reach = Math.hypot(w, h) / 2 / this.scale;
    this.maps = [...s.maps, ...(s.sheets?.(this.mid, reach, () => this.redraw()) ?? [])];
    paintGround(g, this.mid.x, this.mid.z, reach, this.maps, s.lot);
    paintBorders(g, s.borders, 1 / this.scale);

    g.setTransform(dpr, 0, 0, dpr, cx, cy);
    const place = (p: P2): [number, number] => {
      const x = (p.x - this.mid.x) * this.scale, z = (p.z - this.mid.z) * this.scale;
      return [-n.z * x + n.x * z, -n.x * x - n.z * z];
    };
    this.names(place, w, h);
    const u = 1.25;
    for (const m of this.maps) for (const q of marksOf(m)) markAt(g, ...place(q), q.mark, asFuel(q.mark) ? 9.5 * u : 8 * (this.scale < 0.8 ? 0.85 : u) * (q.big ? BIG_MARK : 1)); // 9.5: a filling station's
    markAt(g, ...place(storeOf(s.lot)), 'store', 8 * (this.scale < 0.8 ? 0.85 : u) * BIG_MARK);
    for (const m of this.maps) for (const q of mosquesOf(m)) mosque(g, ...place(q), (q.big ? 9.5 : 8) * (this.scale < 0.8 ? 0.8 : u));
    this.put = [];
    for (const m of this.maps) for (const q of landmarksOf(m)) this.landmark(q.name, ...place(q), 10 * u, s.official.has(q.id));
    for (const m of this.maps) for (const q of cityOf(m)) this.known(q, ...place(q));
    for (const a of s.parking) sign(g, ...place(a), 'P', '#1f6feb', this.scale < 0.8 ? 7 : 8 * u);
    for (const b of s.blips) if (b.kind === 'food') burger(g, ...place(b), this.scale < 0.8 ? 0.7 : u);
    for (const f of s.fuel) jerrycan(g, ...place(f), 9.5 * u);
    for (const b of s.blips) if (b.kind !== 'food') dot(g, ...place(b), 5.2 * u, BLIP[b.kind], u);
    homeMark(g, ...place({ x: 0, z: -s.lot.depth / 2 }));
    if (s.pin) this.goal(s.pin, place);
    this.ruler(w, h);
    if (this.onSpots) {
      const spots = new Map<SpotKind, P2[]>();
      const seen = (kind: SpotKind, p: P2) => {
        const [x, y] = place(p);
        if (Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2) (spots.get(kind) ?? spots.set(kind, []).get(kind)!).push({ x: p.x, z: p.z });
      };
      for (const m of this.maps) {
        for (const q of marksOf(m)) seen(q.mark, q);
        for (const q of mosquesOf(m)) seen('mosque', q);
        for (const q of landmarksOf(m)) seen('famous', q);
        for (const q of cityOf(m)) if (q.transit) seen(q.transit, q);
      }
      seen('store', storeOf(s.lot));
      for (const f of s.fuel) seen('fuel', f);
      this.onSpots(spots, s.pin);
    }
    const [x, y] = place(s.at);
    const [ax, ay] = place({ x: s.at.x + Math.sin(s.heading), z: s.at.z + Math.cos(s.heading) });
    g.translate(x, y);
    g.rotate(Math.atan2(ax - x, y - ay));
    arrow(g, 1.4);
  }

  /** What a round number of metres measures on the map, bottom left. */
  private ruler(w: number, h: number): void {
    const g = this.g, most = 110 / this.scale;
    let m = 10;
    for (const k of [20, 50, 100, 200, 500, 1000, 2000]) if (k <= most) m = k;
    const x = -w / 2 + 14, y = h / 2 - 14, l = m * this.scale, label = m < 1000 ? `${m} m` : `${m / 1000} km`;
    g.lineCap = g.lineJoin = 'round';
    g.font = '700 12px system-ui, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    for (const [col, wide] of [['rgba(10, 14, 20, 0.85)', 5], ['#fff', 2]] as const) {
      g.strokeStyle = col;
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(x, y - 5);
      g.lineTo(x, y);
      g.lineTo(x + l, y);
      g.lineTo(x + l, y - 5);
      g.stroke();
    }
    g.strokeStyle = 'rgba(10, 14, 20, 0.85)';
    g.lineWidth = 4;
    g.strokeText(label, x + 5, y - 5);
    g.fillStyle = '#fff';
    g.fillText(label, x + 5, y - 5);
  }

  /** The chosen spot, with how far it is along the streets. */
  private goal(pin: P2, place: (p: P2) => [number, number]): void {
    const g = this.g, s = this.state!, [x, y] = place(pin);
    goalPin(g, x, y, 9);
    g.font = '800 13px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.strokeStyle = '#3a0a06';
    const label = farText(s.pinFar?.() ?? Math.hypot(pin.x - s.at.x, pin.z - s.at.z));
    g.strokeText(label, x, y + 13);
    g.fillStyle = '#ffd75a';
    g.fillText(label, x, y + 13);
  }

  private due = 0;
  /** More of the map has come: drawn once a frame at most, and only while open. */
  redraw(): void {
    cancelAnimationFrame(this.due);
    this.due = requestAnimationFrame(() => this.canvas.clientWidth && this.draw());
  }

  /** The chosen spot, put there from outside the map (null takes it away). */
  setPin(p: P2 | null): void {
    if (!this.state) return;
    this.state.pin = p;
    this.draw();
  }

  /** A click or tap on the map: the chosen spot goes there, or away when it was clicked itself. */
  private pick(dx: number, dy: number): void {
    const s = this.state;
    if (!s) return;
    const d = this.toMap(dx, dy), p = { x: this.mid.x + d.x, z: this.mid.z + d.z };
    // The pin stands on its tip: its head is what gets clicked.
    const tip = s.pin && this.toMap(dx, dy + 14);
    const hit = tip && Math.hypot(this.mid.x + tip.x - s.pin!.x, this.mid.z + tip.z - s.pin!.z) * this.scale < 20;
    s.pin = hit ? null : p;
    this.onPick(s.pin);
    this.draw();
  }

  /** Names already written: middle and half size. */
  private put: Array<[number, number, number, number]> = [];

  /** A well-known building or a stop; its name only from close by. */
  private known(q: CityMark, x: number, y: number): void {
    if (q.transit) sign(this.g, x, y, q.transit, TRANSIT_COLOUR[q.transit], this.scale < 0.8 ? 6 : 8);
    else dot(this.g, x, y, 4.5, '#7a3fd1', 1);
    if (this.scale >= 0.8) this.label(q.name, x, y + 17, 11, q.transit ? TRANSIT_COLOUR[q.transit] : '#5a27a8');
  }

  /** A well-known place with its name below it. */
  private landmark(name: string, x: number, y: number, r: number, parking: boolean): void {
    famousMark(this.g, x, y, r, parking);
    this.label(name, x, y + r + 9, 12, '#5a27a8');
  }

  /** A name in white outline, left out where it would lie on another. */
  private label(name: string, x: number, y: number, size: number, colour: string): void {
    const { g } = this;
    g.font = `800 ${size}px system-ui, sans-serif`;
    const w = g.measureText(name).width / 2;
    if (this.put.some(([a, b, c, d]) => Math.abs(a - x) < c + w && Math.abs(b - y) < d + size / 2)) return;
    this.put.push([x, y, w, size / 2]);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3.5;
    g.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    g.strokeText(name, x, y);
    g.fillStyle = colour;
    g.fillText(name, x, y);
  }

  /** Street names along their streets, big streets first, none on top of another. */
  private names(place: (p: P2) => [number, number], w: number, h: number): void {
    const { g } = this;
    const rank = { primary: 0, secondary: 1, tertiary: 2, residential: 3, living: 3, service: 4, path: 5 } as const;
    const most = this.scale < 1.3 ? 3 : 4;
    const roads = this.maps.flatMap((m) => m.roads).filter((r) => r.name && rank[r.cls] <= most).sort((a, b) => rank[a.cls] - rank[b.cls]);
    const put: Array<{ x: number; y: number; r: number; name: string }> = [];
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const r of roads) {
      const size = rank[r.cls] < 3 ? 13 : 11;
      g.font = `700 ${size}px system-ui, sans-serif`;
      const wide = g.measureText(r.name).width;
      for (let i = 1; i < r.pts.length; i++) {
        const a = place(r.pts[i - 1]), b = place(r.pts[i]);
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < wide * (this.scale < 1.3 ? 0.25 : 0.55)) continue; // too short a stretch to carry the name
        const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
        if (Math.abs(x) > w / 2 || Math.abs(y) > h / 2) continue;
        if (put.some((o) => Math.hypot(o.x - x, o.y - y) < (o.name === r.name ? 320 : (o.r + wide / 2) * 0.8))) continue;
        put.push({ x, y, r: wide / 2, name: r.name });
        let t = Math.atan2(b[1] - a[1], b[0] - a[0]);
        if (Math.abs(t) > Math.PI / 2) t -= Math.sign(t) * Math.PI; // never upside down
        g.save();
        g.translate(x, y);
        g.rotate(t);
        g.lineWidth = 3.5;
        g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        g.strokeText(r.name, 0, 0);
        g.fillStyle = '#23282e';
        g.fillText(r.name, 0, 0);
        g.restore();
      }
    }
  }
}
