// In-game clock + day and the session countdown (spec §3.4, §8.2.A).

import { CONFIG } from './GameConfig';
import { clamp } from './utils';

export class TimeManager {
  timeRemaining = CONFIG.session.durationSeconds;
  clockMinutes = CONFIG.clock.startMinutes;
  readonly dayLabel = CONFIG.clock.dayLabel;

  reset(): void {
    this.timeRemaining = CONFIG.session.durationSeconds;
    this.clockMinutes = CONFIG.clock.startMinutes;
  }

  // Advance both the countdown and the displayed in-game time of day.
  update(dt: number): void {
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    const span = CONFIG.clock.endMinutes - CONFIG.clock.startMinutes;
    const progressed = 1 - this.timeRemaining / CONFIG.session.durationSeconds;
    this.clockMinutes = CONFIG.clock.startMinutes + clamp(progressed, 0, 1) * span;
  }

  get isOver(): boolean {
    return this.timeRemaining <= 0;
  }
}
