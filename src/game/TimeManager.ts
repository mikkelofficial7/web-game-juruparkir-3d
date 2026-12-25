// In-game clock + day and the session countdown (spec §3.4, §8.2.A).
// The shift length is chosen on the start screen: 5, 10, 15 or 30 minutes,
// or no timer at all (the shift then runs until the player leaves).

import { CONFIG } from './GameConfig';
import { clamp } from './utils';

/** Without a timer the day still passes, as if over a 30-minute shift. */
const OPEN_DAY = 30 * 60;

export class TimeManager {
  /** Shift length in seconds; 0 = no timer. */
  duration = CONFIG.session.durationSeconds;
  timeRemaining = CONFIG.session.durationSeconds;
  clockMinutes = CONFIG.clock.startMinutes;
  private spent = 0;
  readonly dayLabel = CONFIG.clock.dayLabel;

  get timed(): boolean {
    return this.duration > 0;
  }

  /** Choose the shift length in minutes (0 = no timer); takes effect on reset. */
  setMinutes(minutes: number): void {
    this.duration = Math.max(0, minutes) * 60;
  }

  reset(): void {
    this.spent = 0;
    this.timeRemaining = this.timed ? this.duration : Infinity;
    this.clockMinutes = CONFIG.clock.startMinutes;
  }

  // Advance both the countdown and the displayed in-game time of day.
  update(dt: number): void {
    if (this.timed) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      this.spent = this.duration - this.timeRemaining;
    } else this.spent += dt;
    const span = CONFIG.clock.endMinutes - CONFIG.clock.startMinutes;
    const progressed = this.spent / (this.timed ? this.duration : OPEN_DAY);
    this.clockMinutes = CONFIG.clock.startMinutes + clamp(progressed, 0, 1) * span;
  }

  /** Restore a shift in progress (after a page refresh). */
  restore(timeRemaining: number | null, spent: number): void {
    if (this.timed && timeRemaining !== null && Number.isFinite(timeRemaining) && timeRemaining >= 0) this.timeRemaining = timeRemaining;
    else this.spent = spent;
    this.update(0);
  }

  get isOver(): boolean {
    return this.timed && this.timeRemaining <= 0;
  }
}
