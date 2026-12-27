// People do not like a flashlight in the face: whoever stands in the beam for
// a moment complains, and more sharply when it happens again.

import type { P2 } from '../geo/geometry2d';
import type { CollisionWorld } from '../sim/CollisionWorld';

const REACH = 15; // metres
const HALF = 0.24; // radians either side of the middle of the beam
const DWELL = 0.3; // seconds in the light before they mind
const REST = 7; // seconds before the same one complains again
const GAP = 0.6; // seconds between two complaints, so they do not all shout at once
const EYES = 1.4; // metres above the ground

export type DazzledKind = 'foot' | 'seller' | 'driver' | 'officer';

export interface Dazzled {
  /** Who it is, to remember them by. */
  who: object;
  at: P2;
  kind: DazzledKind;
}

export const FIRST: Record<DazzledKind, readonly string[]> = {
  foot: ['Aduh, silau woi!', 'Eh, senternya jangan ke muka dong!', 'Silau, Bang! Apaan sih?', 'Woi, mata gue silau!', 'Bang, turunin senternya dong!', 'Ih, ngapain sih nyenter-nyenter?'],
  seller: ['Silau, Bang! Lagi jualan nih!', 'Aduh, jangan disenterin dong!', 'Bang, senternya ke bawah aja napa!', 'Mau beli apa mau nyenter?'],
  driver: ['Woi, silau! Lagi nyetir nih!', 'Silau, Bang! Bahaya tau!', 'Eh, jangan nyenter orang nyetir!', 'Matiin senternya, nggak kelihatan jalan!'],
  officer: ['Hei! Jangan senter petugas!', 'Turunkan senternya!', 'Silau! Arahkan ke bawah!'],
};
export const AGAIN: Record<DazzledKind, readonly string[]> = {
  foot: ['Dibilangin silau juga!', 'Masih aja! Nyebelin banget sih!', 'Iseng banget sih, Bang!', 'Udah dong, kesel nih lama-lama!'],
  seller: ['Udah dibilang silau! Ganggu orang jualan aja!', 'Masih aja disenterin, kesel nih!'],
  driver: ['Woi, matiin nggak tuh senter!', 'Masih aja nyenter! Kesel gue!'],
  officer: ['Sudah dibilang, turunkan senternya!', 'Sekali lagi, senternya saya sita!'],
};

export class Dazzle {
  private lit = new Map<object, number>();
  private known = new WeakMap<object, { until: number; line: string }>();
  private clock = 0;
  private next = 0;

  /** One step of the beam (`from` the lamp, along the heading); returns whoever complains now, and what they say. */
  update(dt: number, beam: { from: P2 & { y: number }; heading: number } | null, all: Iterable<Dazzled>, walls: CollisionWorld): { hit: Dazzled; line: string } | null {
    this.clock += dt;
    if (!beam) {
      this.lit.clear();
      return null;
    }
    const now = new Map<object, number>();
    let best: Dazzled | null = null;
    let bd = Infinity;
    for (const t of all) {
      const dx = t.at.x - beam.from.x, dz = t.at.z - beam.from.z;
      const d = Math.hypot(dx, dz);
      if (d > REACH || d < 0.05) continue;
      const off = Math.atan2(dx, dz) - beam.heading;
      // Close by, a body fills more of the beam.
      if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > HALF + Math.atan(0.3 / d)) continue;
      if (walls.raycast(beam.from, { x: t.at.x, y: EYES, z: t.at.z }) < 1) continue;
      const time = (this.lit.get(t.who) ?? 0) + dt;
      now.set(t.who, time);
      if (time < DWELL || d >= bd || this.clock < (this.known.get(t.who)?.until ?? 0)) continue;
      [best, bd] = [t, d];
    }
    this.lit = now;
    if (!best || this.clock < this.next) return null;
    const before = this.known.get(best.who);
    const lines = (before ? AGAIN : FIRST)[best.kind].filter((l) => l !== before?.line);
    const line = lines[Math.floor(Math.random() * lines.length)];
    this.known.set(best.who, { until: this.clock + REST + Math.random() * 3, line });
    this.next = this.clock + GAP;
    return { hit: best, line };
  }
}
