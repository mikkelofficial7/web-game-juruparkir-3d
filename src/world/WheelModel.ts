// Wheels, centred at the origin with the axle along x, the same on both faces.

import type * as THREE from 'three';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';

type V3 = [number, number, number];
/** Rim design: alloys by spoke count, steel with a hub cap, flat EV disc, truck disc, twin rear tyres. */
export type Rim = 'five' | 'twin' | 'ten' | 'six' | 'steel' | 'cap' | 'aero' | 'truck' | 'dual';

const BLACK = rgb(0x17181a);
const TYRE = rgb(0x232426);
const RIM = rgb(0xb9bec2);
const DARK = rgb(0x33363a);

export function wheelModel(r: number, w: number, rim: Rim): THREE.BufferGeometry {
  const b = new MeshBatch();
  const seg = 24;
  const big = rim === 'truck' || rim === 'dual';
  const well = big ? 0.6 : rim === 'steel' || rim === 'cap' ? 0.62 : 0.7; // rim edge as a share of the radius
  const prof: Array<[number, number, RGB]> = [[r * well, -w / 2, BLACK], [r * 0.93, -w / 2, BLACK], [r, -w * 0.36, TYRE], [r, w * 0.36, TYRE], [r * 0.93, w / 2, BLACK], [r * well, w / 2, BLACK]];
  if (rim === 'dual') prof.splice(3, 0, [r, -w * 0.05, TYRE], [r * 0.86, -w * 0.03, BLACK], [r * 0.86, w * 0.03, BLACK], [r, w * 0.05, TYRE]);
  b.loft(prof.map(([rr, x]) => Array.from({ length: seg }, (_, i) => {
    const t = (i / seg) * Math.PI * 2;
    return [x, Math.cos(t) * rr, Math.sin(t) * rr] as V3;
  })), (i) => prof[i][2], true);
  const blade = (s: number, x: number, t: number, r0: number, r1: number, h0: number, h1: number, col: RGB) => {
    const c = Math.cos(t), q = Math.sin(t);
    const p = (rad: number, side: number): V3 => [x, c * rad - q * side, q * rad + c * side];
    const a = p(r0, -h0), e = p(r0, h0), f = p(r1, h1), g = p(r1, -h1);
    s > 0 ? b.quad(g, f, e, a, col) : b.quad(a, e, f, g, col);
    s > 0 ? b.quad(a, e, f, g, shade(col, 0.6)) : b.quad(g, f, e, a, shade(col, 0.6));
  };
  for (const s of [-1, 1]) {
    const x = (s * w) / 2, R = r * (well + 0.02);
    const disc = (at: number, rad: number, col: RGB) => b.tube([x - s * (at + 0.004), 0, 0], [x - s * at, 0, 0], rad, rad, 20, col, true);
    const ring = (at: number, r0: number, r1: number, col: RGB) => {
      const circle = (rad: number, d: number) => Array.from({ length: seg }, (_, i) => [x - s * d, Math.cos((i / seg) * Math.PI * 2) * rad, Math.sin((i / seg) * Math.PI * 2) * rad] as V3);
      b.loft([circle(r1, at), circle(r0, at + 0.012)], col, true, s < 0);
    };
    if (big) {
      // Pressed steel disc: domed at the front, dished behind twin tyres, wheel nuts round the hub.
      const deep = rim === 'dual' ? 0.11 : 0.03, steel = rgb(0xc9c7c0);
      disc(deep, R, steel);
      ring(0.005, R * 0.9, R, shade(steel, 0.8));
      b.tube([x - s * deep, 0, 0], [x - s * (rim === 'dual' ? 0.02 : -0.03), 0, 0], r * 0.25, r * 0.17, 14, shade(steel, 0.75), true);
      for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2;
        b.tube([x - s * deep, Math.cos(t) * r * 0.36, Math.sin(t) * r * 0.36], [x - s * (deep - 0.03), Math.cos(t) * r * 0.36, Math.sin(t) * r * 0.36], 0.018, 0.014, 6, DARK, true);
        blade(s, x - s * (deep - 0.006), t + 0.39, r * 0.43, r * 0.52, r * 0.05, r * 0.05, DARK);
      }
      continue;
    }
    if (rim === 'steel' || rim === 'cap') {
      const c = rim === 'cap' ? RIM : rgb(0x8d9296);
      disc(0.02, R, c);
      ring(0.004, R * 0.88, R, shade(c, 0.85));
      b.tube([x - s * 0.02, 0, 0], [x + s * 0.004, 0, 0], r * 0.2, r * 0.15, 12, rim === 'cap' ? RIM : DARK, true);
      for (let i = 0; i < 8; i++) blade(s, x - s * 0.014, (i / 8) * Math.PI * 2, r * 0.36, r * 0.5, r * 0.045, r * (rim === 'cap' ? 0.075 : 0.05), DARK);
      continue;
    }
    if (rim === 'aero') {
      disc(0.01, R, rgb(0xd9dddf));
      for (let i = 0; i < 5; i++) blade(s, x - s * 0.004, (i / 5) * Math.PI * 2, r * 0.22, r * 0.6, r * 0.05, r * 0.11, DARK);
      b.tube([x - s * 0.01, 0, 0], [x + s * 0.004, 0, 0], r * 0.14, r * 0.12, 12, RIM, true);
      continue;
    }
    disc(0.03, R, rgb(0x26292c));
    ring(0.002, R * 0.93, R, RIM);
    b.tube([x - s * 0.05, 0, 0], [x + s * 0.002, 0, 0], r * 0.17, r * 0.14, 12, RIM, true);
    const n = rim === 'five' ? 5 : rim === 'six' ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      if (rim === 'five') blade(s, x - s * 0.007, t, r * 0.1, R * 0.96, r * 0.075, r * 0.1, RIM);
      else if (rim === 'six') blade(s, x - s * 0.007, t, r * 0.1, R * 0.96, r * 0.095, r * 0.075, RIM);
      else if (rim === 'ten') blade(s, x - s * 0.007, t, r * 0.1, R * 0.96, r * 0.035, r * 0.045, RIM);
      else blade(s, x - s * (i % 2 ? 0.007 : 0.012), t + (i % 2 ? -0.13 : 0.13), r * 0.1, R * 0.96, r * 0.045, r * 0.04, i % 2 ? RIM : rgb(0x8f959a));
    }
  }
  return b.build();
}
