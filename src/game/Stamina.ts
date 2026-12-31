// The breath the attendant has for running: gone after five minutes of it without a stop, back after five
// minutes of anything else. Out of breath they can only walk until a little of it is back.

import { CONFIG } from './GameConfig';
import { clamp } from './utils';

export class Stamina {
  /** What is left, 0..1. */
  left = 1;
  /** Out of breath: no running until `CONFIG.stamina.again` is back. */
  spent = false;

  reset(left: unknown = 1, spent = false): void {
    this.left = Number.isFinite(left) ? clamp(left as number, 0, 1) : 1;
    this.spent = this.left <= 0 || (spent && this.left < CONFIG.stamina.again);
  }

  /** `running` on foot for `dt` seconds, or not. True at the moment nothing is left. */
  update(dt: number, running: boolean): boolean {
    const { run, rest, again } = CONFIG.stamina;
    this.left = clamp(this.left + (running ? -dt / run : dt / rest), 0, 1);
    if (this.left <= 0 && !this.spent) return (this.spent = true);
    if (this.left >= again) this.spent = false;
    return false;
  }
}
