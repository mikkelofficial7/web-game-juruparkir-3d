// Round radar in the bottom-left corner: streets and buildings around the
// attendant, turned so that ahead is always up, with blips for what matters.
//
// The ground is drawn north-up on an off-screen canvas a little wider than the
// view and redrawn only after a walk or when more map has loaded; each frame
// just turns that picture and puts the blips on top.

import { t } from '../i18n';
import type { P2 } from '../geo/geometry2d';
import type { MapData } from '../geo/types';
import { arrow, asFuel, BIG_MARK, BLIP, type BlipKind, burger, cityOf, dot, famousMark, goalPin, homeMark, jerrycan, LAND, landmarksOf, type MapState, markAt, marksOf, mosque, mosquesOf, paintBorders, paintGround, sign, storeOf, TRANSIT_COLOUR } from './MapArt';

export interface MiniMapView extends MapState {
  forward: P2;
  right: P2;
  /** Metres from the centre to the rim. */
  reach: number;
}

const HALF = 170; // metres from the middle of the ground picture to its edge
const PPM = 3; // its pixels per metre
const ROOM = 1.16; // canvas over circle: what sits on the rim is not cut off; as --room in hud.css
const DRIFT = 45; // redraw after moving this far

export class MiniMap {
  private g: CanvasRenderingContext2D;
  private ground = document.createElement('canvas');
  private mid: P2 = { x: 0, z: 0 };
  private drawn: MapData[] = [];
  private reach = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    this.ground.width = this.ground.height = HALF * 2 * PPM;
  }

  update(v: MiniMapView, dt: number): void {
    const css = this.canvas.clientWidth;
    if (!css) return;
    const px = Math.round(css * Math.min(window.devicePixelRatio || 1, 2));
    if (this.canvas.width !== px) this.canvas.width = this.canvas.height = px;
    this.reach = this.reach ? this.reach + (v.reach - this.reach) * (1 - Math.exp(-2 * dt)) : v.reach;

    const stale = v.maps.length !== this.drawn.length || v.maps.some((m, i) => m !== this.drawn[i]);
    if (stale || Math.hypot(v.at.x - this.mid.x, v.at.z - this.mid.z) > DRIFT) this.paint(v);

    const g = this.g;
    const c = px / 2;
    const u = px / 200 / ROOM; // drawn as if the circle were 200 px wide
    const rim = 95 * u;
    const k = rim / this.reach;
    const { forward: f, right: r } = v;
    const onMap = (x: number, z: number): [number, number] => [(x * r.x + z * r.z) * k, -(x * f.x + z * f.z) * k];

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, px, px);
    g.save();
    g.beginPath();
    g.arc(c, c, rim, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = LAND;
    g.fillRect(0, 0, px, px);
    g.setTransform(r.x * k, -f.x * k, r.z * k, -f.z * k, c, c);
    g.drawImage(this.ground, this.mid.x - HALF - v.at.x, this.mid.z - HALF - v.at.z, HALF * 2, HALF * 2);
    g.restore();

    // Rim: thick black ring with a thin light edge.
    g.setTransform(1, 0, 0, 1, c, c);
    g.beginPath();
    g.arc(0, 0, rim, 0, Math.PI * 2);
    g.lineWidth = 8 * u;
    g.strokeStyle = '#0b0d10';
    g.stroke();
    g.beginPath();
    g.arc(0, 0, rim - 4 * u, 0, Math.PI * 2);
    g.lineWidth = u;
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.stroke();

    /** Screen place of a world point; null when off the map and not wanted on the rim. */
    const place = (p: P2, far: boolean): [number, number] | null => {
      const [x, y] = onMap(p.x - v.at.x, p.z - v.at.z);
      const d = Math.hypot(x, y), max = rim - 6 * u;
      if (d <= max) return [x, y];
      return far ? [(x / d) * max, (y / d) * max] : null;
    };
    for (const m of v.maps) for (const q of marksOf(m)) {
      const at = place(q, false);
      if (at) markAt(g, at[0], at[1], q.mark, asFuel(q.mark) ? 9 * u : 8 * u * (q.big ? BIG_MARK : 1)); // 9: a filling station's
    }
    for (const m of v.maps) for (const q of mosquesOf(m)) {
      const at = place(q, false);
      if (at) mosque(g, at[0], at[1], (q.big ? 9 : 7.5) * u);
    }
    for (const m of v.maps) for (const q of cityOf(m)) {
      const at = q.transit && place(q, false);
      if (at) sign(g, at[0], at[1], q.transit!, TRANSIT_COLOUR[q.transit!], 6 * u);
    }
    for (const m of v.maps) for (const q of landmarksOf(m)) {
      const at = place(q, false);
      if (at) famousMark(g, at[0], at[1], 9 * u, v.official.has(q.id));
    }
    for (const a of v.parking) {
      const at = place(a, false);
      if (at) sign(g, at[0], at[1], 'P', '#1f6feb', 7 * u);
    }
    for (const b of v.blips) {
      const at = b.kind === 'food' && place(b, false);
      if (at) burger(g, at[0], at[1], u);
    }
    for (const f of v.fuel) {
      const at = place(f, false);
      if (at) jerrycan(g, at[0], at[1], 9 * u);
    }
    for (const b of v.blips) {
      const at = b.kind !== 'food' && place(b, !!b.far);
      if (at) dot(g, at[0], at[1], 5.2 * u, BLIP[b.kind as Exclude<BlipKind, 'food'>], u);
    }
    const shop = place(storeOf(v.lot), false);
    if (shop) markAt(g, shop[0], shop[1], 'store', 8 * u * BIG_MARK);
    const home = place({ x: 0, z: -v.lot.depth / 2 }, true)!;
    homeMark(g, home[0], home[1]);

    const n = onMap(v.north.x, v.north.z);
    const nl = Math.hypot(n[0], n[1]) || 1;
    sign(g, (n[0] / nl) * rim, (n[1] / nl) * rim, t('U'), '#0b0d10', 7 * u);

    if (v.pin) {
      const r = 5.5 * u, [x, y] = onMap(v.pin.x - v.at.x, v.pin.z - v.at.z), d = Math.hypot(x, y);
      // Out of view: its head on the ring, on top of it.
      if (d > rim - 6 * u) goalPin(g, (x / d) * rim, (y / d) * rim + r * 1.75, r);
      else goalPin(g, x, y, r);
    }

    // The attendant: a white arrow, always in the middle.
    const [hx, hy] = onMap(Math.sin(v.heading), Math.cos(v.heading));
    g.rotate(Math.atan2(hx, -hy));
    arrow(g, u);
  }

  /** Draw the ground around the player, north-up in map axes (x right, z down). */
  private paint(v: MiniMapView): void {
    const g = this.ground.getContext('2d')!;
    this.mid = { x: v.at.x, z: v.at.z };
    this.drawn = [...v.maps];
    const { x: mx, z: mz } = this.mid;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = LAND;
    g.fillRect(0, 0, this.ground.width, this.ground.height);
    g.setTransform(PPM, 0, 0, PPM, (HALF - mx) * PPM, (HALF - mz) * PPM);
    paintGround(g, mx, mz, HALF, v.maps, v.lot);
    paintBorders(g, v.borders, 1);
  }
}
