// When to ask for the weather: at the start of a shift, then after every 30
// minutes of play. Time in Jeda or in the menu does not count.

import type { Weather } from '../geo/WeatherClient';

export const WEATHER_EVERY = 30 * 60;
/** After a failed request (s). */
export const WEATHER_RETRY = 2 * 60;

export class WeatherWatch {
  private left = 0;
  private asked = 0;

  constructor(
    private ask: () => Promise<Weather>,
    private show: (w: Weather) => void,
  ) {}

  /** Ask now; an answer that comes after a newer question is dropped. */
  async check(): Promise<void> {
    const id = ++this.asked;
    this.left = WEATHER_EVERY;
    try {
      const w = await this.ask();
      if (id === this.asked) this.show(w);
    } catch (err) {
      console.warn('[cuaca]', err);
      if (id === this.asked) this.left = WEATHER_RETRY; // the last known weather stays
    }
  }

  /** Called while playing, with the seconds played. */
  update(dt: number): void {
    this.left -= dt;
    if (this.left <= 0) void this.check();
  }

  /** Another place: whatever is still on its way no longer counts. */
  forget(): void {
    this.asked++;
  }
}
