// Keeping the picture steady. FramePace decides which screen refreshes get a
// new frame; Relief gives way step by step while a device cannot keep up, and
// takes it back once there is room. Pure logic: SceneManager acts on it.

/** Even spacing of frames: 60 a second at most where a preset says so, or half of that. */
export class FramePace {
  limit = Infinity;
  /** The device cannot hold 60: a steady 30 looks calmer than anything uneven. */
  half = false;
  private last = -Infinity;
  private prev = -Infinity;
  private gaps: number[] = [];

  /** The quickest this screen was seen to refresh: when every frame is late the gaps seen lately say nothing of it. */
  private quickest = 1000 / 60;
  /** Time between two refreshes of this screen (ms). */
  private get period(): number {
    if (this.gaps.length >= 8) this.quickest = Math.min(this.quickest, [...this.gaps].sort((a, b) => a - b)[Math.floor(this.gaps.length * 0.2)]);
    return this.quickest;
  }
  /** Refreshes per frame: whole ones, so that every frame stays equally long. */
  private get every(): number {
    const want = this.half ? 30 : this.limit;
    return want === Infinity ? 1 : Math.max(1, Math.ceil(1000 / want / this.period - 0.3));
  }
  private spacing = { n: 1, period: 1000 / 60, at: -Infinity };
  /** How long a frame takes when all goes well (ms); never asks for more than 60 a second. */
  get goal(): number {
    return Math.max(1000 / 60, this.spacing.n * this.spacing.period);
  }

  /** The screen refreshes at `t` (ms): is it time for a frame? */
  due(t: number): boolean {
    const gap = t - this.prev;
    this.prev = t;
    if (gap > 2 && gap < 60) {
      this.gaps.push(gap);
      if (this.gaps.length > 40) this.gaps.shift();
    }
    if (t - this.spacing.at > 500) this.spacing = { n: this.every, period: this.period, at: t };
    const { n, period } = this.spacing;
    if (n > 1 && t - this.last < (n - 0.5) * period) return false;
    this.last = t;
    return true;
  }
  /** Look again at once, after `limit` or `half` changed. */
  reset(): void {
    this.spacing.at = -Infinity;
  }
}

/** Least share of the preset's resolution: phones and tablets may go a little lower. */
const LEAST = 0.6, LEAST_TOUCH = 0.5;

/** Processor time (ms a frame, at 30) under which 60 is tried again. */
const RETRY = 22;

export class Relief {
  /** Share of the preset's resolution. */
  scale = 1;
  /** 30 frames a second. */
  half = false;
  /** Share of the preset's view. */
  reach = 1;
  private slow = 0;
  private fast = 0;
  private busy = 0;
  /** Seconds of ease before anything is taken back; longer each time that turned out too much. */
  private hold = 12;
  private raised = Infinity;

  /** `mayHalve`: phones and tablets; `weak`: one of the smallest, which starts out at 30. */
  private least: number;

  constructor(private mayHalve = false, weak = false) {
    this.half = mayHalve && weak;
    this.least = mayHalve ? LEAST_TOUCH : LEAST;
  }

  /** A frame took `dt` seconds, `busy` ms of it worked by the processor; true when something changed. */
  step(dt: number, busy: number, goal: number): boolean {
    this.busy += (busy - this.busy) * 0.04;
    this.raised += dt;
    const ms = dt * 1000;
    this.slow = ms > goal * (this.half ? 1.2 : 1.4) ? this.slow + dt : Math.max(0, this.slow - dt * 0.3); // one frame in eight late is already seen
    this.fast = ms < goal * 1.15 ? this.fast + dt : Math.max(0, this.fast - dt * 4);
    if (this.slow > 1.8) return this.give();
    return this.fast > this.hold && this.take();
  }

  private give(): boolean {
    this.slow = this.fast = 0;
    if (this.raised < 20) this.hold = Math.min(300, this.hold * 2);
    // Fewer pixels do not help a processor that is behind.
    if (this.mayHalve && !this.half && (this.busy > 15 || this.scale <= this.least)) this.half = true;
    else if (this.scale > this.least) this.scale = Math.max(this.least, this.scale * 0.85);
    else if (this.reach > 0.6) this.reach = Math.max(0.6, this.reach - 0.2);
    else return false;
    return true;
  }

  private take(): boolean {
    this.fast = 0;
    if (this.reach < 1) this.reach = Math.min(1, this.reach + 0.2);
    // At 30 a phone clocks its processor down, so `busy` reads higher than it would at 60: only a try tells.
    // One that fails is given up within seconds, and the next waits twice as long (`hold`).
    else if (this.half && this.busy < RETRY) this.half = false;
    else if (this.scale < 1) this.scale = Math.min(1, this.scale * 1.1);
    else return false;
    this.raised = 0;
    return true;
  }
}
