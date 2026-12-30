// Performance numbers on screen, for tuning on a real phone: open the game with
// ?perf=1 in the address. Shows what each frame costs and where the time goes;
// a tap copies a summary to paste in a message. Off unless asked for: nothing
// is measured or drawn then.

export interface PerfFrame {
  /** Real seconds since the frame before. */
  dt: number;
  /** Milliseconds worked by the processor on the simulation (traffic, people, the attendant). */
  sim: number;
  /** Milliseconds worked by the processor on culling and handing the picture to the graphics chip. */
  draw: number;
  calls: number;
  triangles: number;
  /** Pixels drawn (millions), the preset's share of them still given, and whether frames are halved to 30. */
  pixels: number;
  scale: number;
  half: boolean;
  reach: number;
  quality: string;
  traffic: number;
  people: number;
}

const LATE_MS = 20; // a frame later than this is a visible hitch at 60

export class PerfOverlay {
  static readonly on = typeof location !== 'undefined' && new URLSearchParams(location.search).has('perf');

  private el = document.createElement('pre');
  // The last half second.
  private n = 0;
  private time = 0;
  private worst = 0;
  private sim = 0;
  private draw = 0;
  // The whole time played.
  private total = { frames: 0, time: 0, late: 0, worst: 0, sim: 0, draw: 0, calls: 0 };
  private last: PerfFrame | null = null;
  private text = '';

  constructor(private gpu: string) {
    Object.assign(this.el.style, {
      position: 'fixed', top: '4px', left: '50%', transform: 'translateX(-50%)', zIndex: '99999', margin: '0',
      padding: '5px 8px', background: 'rgba(0,0,0,0.72)', color: '#9effa8', font: '11px/1.35 ui-monospace, Menlo, monospace',
      borderRadius: '6px', pointerEvents: 'auto', whiteSpace: 'pre', userSelect: 'none', cursor: 'pointer',
    } satisfies Partial<CSSStyleDeclaration>);
    this.el.title = 'Tap to copy';
    this.el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      void this.copy();
    });
    document.body.appendChild(this.el);
  }

  /** Only frames of play count: menus and pauses would flatter the numbers. */
  frame(f: PerfFrame, playing: boolean): void {
    if (!playing || f.dt <= 0 || f.dt > 0.5) return;
    const ms = f.dt * 1000;
    this.last = f;
    this.n++;
    this.time += f.dt;
    this.worst = Math.max(this.worst, ms);
    this.sim += f.sim;
    this.draw += f.draw;
    const t = this.total;
    t.frames++;
    t.time += f.dt;
    t.worst = Math.max(t.worst, ms);
    t.sim += f.sim;
    t.draw += f.draw;
    t.calls += f.calls;
    if (ms > LATE_MS) t.late++;
    if (this.time >= 0.5) this.show();
  }

  private show(): void {
    const f = this.last!, t = this.total, n = this.n;
    const fps = n / this.time, cpu = (this.sim + this.draw) / n, frame = (this.time * 1000) / n;
    // Held at 30 by the game itself: then the frame time says nothing, the processor's share of 60's budget does.
    const budget = f.half ? 1000 / 60 : frame;
    const bound = cpu > budget * 0.75 ? 'CPU-bound' : frame > 18 && !f.half ? 'GPU-bound?' : 'ok';
    const mins = Math.floor(t.time / 60), secs = Math.floor(t.time % 60);
    this.text = [
      `${f.quality} · ${fps.toFixed(0)} fps · frame ${frame.toFixed(1)} ms (worst ${this.worst.toFixed(0)}) · ${bound}`,
      `CPU ${cpu.toFixed(1)} ms = sim ${(this.sim / n).toFixed(1)} + draw ${(this.draw / n).toFixed(1)}`,
      `calls ${f.calls} · tris ${(f.triangles / 1e6).toFixed(2)}M · ${f.pixels.toFixed(2)} MP ×${f.scale.toFixed(2)}${f.half ? ' · 30fps' : ''}${f.reach < 1 ? ` · view ×${f.reach.toFixed(1)}` : ''}`,
      `traffic ${f.traffic} · people ${f.people}`,
      `played ${mins}:${String(secs).padStart(2, '0')} · avg ${(t.frames / t.time).toFixed(0)} fps · late ${((t.late / t.frames) * 100).toFixed(0)}% · worst ${t.worst.toFixed(0)} ms`,
      `avg CPU sim ${(t.sim / t.frames).toFixed(1)} + draw ${(t.draw / t.frames).toFixed(1)} ms · calls ${(t.calls / t.frames).toFixed(0)}`,
      `${this.gpu} · ${navigator.hardwareConcurrency ?? '?'} cores · ${(navigator as { deviceMemory?: number }).deviceMemory ?? '?'} GB · ${screen.width}x${screen.height}@${devicePixelRatio}`,
    ].join('\n');
    this.el.textContent = this.text;
    this.n = this.time = this.worst = this.sim = this.draw = 0;
  }

  private async copy(): Promise<void> {
    if (!this.text) return;
    try {
      await navigator.clipboard.writeText(this.text);
    } catch {
      // Older browsers: through a hidden text box.
      const a = Object.assign(document.createElement('textarea'), { value: this.text });
      document.body.appendChild(a);
      a.select();
      document.execCommand('copy');
      a.remove();
    }
    const was = this.el.style.color;
    this.el.style.color = '#ffd166';
    this.el.textContent = this.text + '\n(copied)';
    setTimeout(() => (this.el.style.color = was), 900);
  }
}
