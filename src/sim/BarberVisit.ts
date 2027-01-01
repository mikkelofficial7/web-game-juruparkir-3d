// A passer-by who goes in for a haircut: to the chair, sat down in it, cut by the barber, up and out again.

import { dist, type P2 } from '../geo/geometry2d';
import { ChairSit, type Poise, Stroll } from './BarberChair';
import type { Mart, MartChair } from './Mart';

interface Body extends P2 { h: number; speed: number; poise: Poise | null }

export class BarberVisit {
  /** Nobody starts while the attendant is this close to the door (m), and whoever sits there gets up. */
  static readonly ROOM = 13;
  /** Whether the chair on the ground floor is free for a passer-by. */
  static free(m: Mart, player?: P2): boolean {
    const c = m.kind === 'barber' ? m.chairs?.[0] : undefined;
    return !!c && !c.by && (!player || dist(m.front, player) > BarberVisit.ROOM + 5);
  }

  private chair: MartChair;
  private way: P2[];
  private sit: ChairSit | null = null;
  private out: Stroll | null = null;
  private leaving = false;

  constructor(private mart: Mart) {
    this.chair = mart.chairs![0];
    this.chair.by = this;
    // In at the door, well past the barber who waits beside it, and to the chair.
    this.way = [...(mart.entry ?? []), mart.cashiers![0].via!, this.chair.beside];
  }

  /** Time to go: up from the chair once they are seated in it. */
  leave(): void {
    this.leaving = true;
  }

  /** They are gone from here at once, seen by nobody: the chair is free again, and as it was. */
  drop(): void {
    const c = this.chair;
    if (c.by !== this) return;
    c.by = null;
    c.busy = false;
    c.lift = c.rest = 0;
  }

  step(p: Body, dt: number): 'going' | 'in' | 'out' {
    const c = this.chair;
    if (!this.sit) {
      this.sit = new ChairSit(c, p, this.way, () => !!c.tended, 1.15);
      c.tended = false;
    }
    if (this.out) {
      const w = this.out.step(dt);
      Object.assign(p, { x: w.x, z: w.z, h: w.h, speed: w.speed, poise: null });
      return w.over ? 'out' : 'going';
    }
    if (this.sit.close) c.busy = true;
    if (this.leaving) this.sit.leave();
    const at = this.sit.step(dt);
    Object.assign(p, { x: at.x, z: at.z, h: at.h, speed: at.speed, poise: at.poise });
    if (this.sit.over) {
      this.out = new Stroll(at, [...this.way.slice(0, -1).reverse(), this.mart.front], 1.15);
      c.busy = false;
      c.by = null;
    }
    return this.sit.seated ? 'in' : 'going';
  }
}
