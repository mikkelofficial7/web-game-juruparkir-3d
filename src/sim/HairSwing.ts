// How loose hair lags behind a head that walks, runs, turns and jumps: one damped spring for the whole head,
// from which every lock bends as far as it is long and loose (world/HairArt).

type V3 = [number, number, number];

/** How far a lock that is quite loose may get from where it hangs (m). */
export const MOST = 0.032;
/** Pull back to where it hangs, and what stills it; how much a jolt moves it, and the wind of going fast. */
const SPRING = 150, DAMP = 11, JOLT = 0.5, WIND = 0.0034;

export class HairSwing {
  readonly at: V3 = [0, 0, 0];
  private v: V3 = [0, 0, 0];
  private last: V3 | null = null;
  private pace: V3 = [0, 0, 0];

  /** The tips of the hair would be at `p` in the world after `dt` seconds if they did not lag behind. */
  step(p: V3, dt: number): void {
    if (!(dt > 0)) return;
    const from = this.last;
    this.last = [...p];
    // Just put there, or from one end of the street to the other: no swing. After a pause neither.
    if (!from || dt > 0.25 || Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) > 1.2) return this.rest();
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let k = 0; k < 3; k++) {
      const pace = this.pace[k] + ((p[k] - from[k]) / dt - this.pace[k]) * Math.min(1, dt * 22), jolt = Math.max(-28, Math.min(28, (pace - this.pace[k]) / dt));
      this.pace[k] = pace;
      for (let i = 0; i < n; i++) {
        this.v[k] += (-SPRING * (this.at[k] + pace * WIND) - DAMP * this.v[k] - jolt * JOLT) * h;
        this.at[k] += this.v[k] * h;
      }
    }
    const far = Math.hypot(...this.at);
    if (far > MOST) for (let k = 0; k < 3; k++) { this.at[k] *= MOST / far; this.v[k] *= 0.6; }
  }

  private rest(): void {
    for (const a of [this.at, this.v, this.pace]) a.fill(0);
  }
}
