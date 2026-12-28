// The dial shown while driving a motorbike or a car: 0 to 200 km/h, above the
// reputation card on computers and above the steering arrows on phones and tablets.

const MAX = 200;
const CX = 130, CY = 124, R = 108;

/** A point on the dial: 0 km/h at the left end, MAX at the right end. */
const at = (kmh: number, r: number) => {
  const a = Math.PI * (1 - kmh / MAX);
  return `${(CX + Math.cos(a) * r).toFixed(1)} ${(CY - Math.sin(a) * r).toFixed(1)}`;
};
const arc = (from: number, to: number, r: number) => `M${at(from, r)}A${r} ${r} 0 0 1 ${at(to, r)}`;

export class Speedometer {
  readonly el = document.createElement('div');
  private digits: SVGTextElement;
  private fill: SVGPathElement;
  private shown = -1;

  constructor() {
    const ticks = Array.from({ length: MAX / 10 + 1 }, (_, i) => i * 10)
      .map((v) => `<path d="M${at(v, R - 8)}L${at(v, v % 50 ? R - 14 : R - 19)}"/>`)
      .join('');
    // The end labels sit a little above the base line.
    const labels = [0, 50, 100, 150, 200]
      .map((v) => {
        const [x, y] = at(Math.min(192, Math.max(8, v)), R - 32).split(' ');
        return `<text x="${x}" y="${Number(y) + 5}">${v}</text>`;
      })
      .join('');
    this.el.className = 'speedo hidden';
    this.el.setAttribute('role', 'img');
    this.el.innerHTML = `<svg viewBox="0 0 260 150" aria-hidden="true">
      <path class="face" d="M10 134A120 120 0 0 1 250 134L190 134L180 144H80L70 134Z"/>
      <path class="track" d="${arc(0, MAX, R)}"/>
      <path class="red" d="${arc(160, MAX, R)}"/>
      <path class="blue" pathLength="${MAX}" d="${arc(0, MAX, R)}"/>
      <g class="ticks">${ticks}</g>
      <g class="labels">${labels}</g>
      <text class="digits" x="${CX}" y="112">0</text>
      <text class="unit" x="${CX}" y="131">KM/H</text>
      <path class="base" d="M10 134H70L80 144H180L190 134H250"/>
    </svg>`;
    this.digits = this.el.querySelector('.digits')!;
    this.fill = this.el.querySelector('.blue')!;
  }

  /** `kmh` to show; null puts the dial away. */
  set(kmh: number | null): void {
    this.el.classList.toggle('hidden', kmh === null);
    if (kmh === null) return;
    const v = Math.min(MAX, Math.round(Math.abs(kmh)));
    if (v === this.shown) return;
    this.shown = v;
    this.digits.textContent = String(v);
    this.el.setAttribute('aria-label', `${v} km/h`);
    this.fill.style.strokeDasharray = `${v} ${MAX}`;
    this.fill.style.visibility = v ? 'visible' : 'hidden';
  }
}
