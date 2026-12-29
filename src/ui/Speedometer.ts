// The dial shown while driving a motorbike or a car, after the owner's picture
// (a.jpeg): 0 to 200 km/h round the edge, the tank in a small dial at the foot.
// Drawn in the picture's own pixels, so every number here can be measured there.

const MAX = 200;
/** Middle of the big dial, and how far 0 and 200 lie below its sides (degrees). */
const CX = 1288, CY = 1006, DROP = 14.4;
/** Middle of the fuel dial; the needle swings this far to E and to F (degrees from upright). */
const FY = 1148, SWING = 52;

const round = (n: number) => Math.round(n * 10) / 10;
/** Point at `deg` clockwise from straight up. */
const at = (deg: number, r: number, cy = CY) => `${round(CX + Math.sin((deg * Math.PI) / 180) * r)} ${round(cy - Math.cos((deg * Math.PI) / 180) * r)}`;
const arc = (a: number, b: number, r: number, cy = CY) => `M${at(a, r, cy)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${at(b, r, cy)}`;
const speedAngle = (kmh: number) => (kmh / MAX - 0.5) * (180 + 2 * DROP);
const fuelAngle = (share: number) => (share * 2 - 1) * SWING;
/** A dome cut off level at `y`. */
const dome = (r: number, y: number, cy = CY) => {
  const x = Math.sqrt(r * r - (y - cy) ** 2);
  return `M${round(CX - x)} ${y}A${r} ${r} 0 1 1 ${round(CX + x)} ${y}Z`;
};

/** Where the numbers stand in the picture (middle of each). */
const LABELS: Array<[kmh: number, x: number, y: number]> = [
  [0, 710, 1148], [20, 716, 935], [40, 780, 735], [60, 909, 574], [80, 1084, 466], [100, 1288, 424],
  [120, 1493, 466], [140, 1646, 574], [160, 1776, 735], [180, 1838, 935], [200, 1822, 1148],
];

export class Speedometer {
  readonly el = document.createElement('div');
  private digits: SVGTextElement;
  private needle: SVGPathElement;
  private tank: SVGPathElement;
  private shown = '';

  constructor() {
    const ticks = (list: number[], inner: number) => list.map((v) => `M${at(speedAngle(v), 697)}L${at(speedAngle(v), inner)}`).join('');
    const fives = Array.from({ length: MAX / 5 + 1 }, (_, i) => i * 5);
    this.el.className = 'speedo hidden';
    this.el.setAttribute('role', 'img');
    this.el.innerHTML = `<svg viewBox="460 178 1656 1108" aria-hidden="true">
      <defs>
        <linearGradient id="sp-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33475a"/><stop offset="1" stop-color="#253244"/></linearGradient>
        <radialGradient id="sp-glow" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="765">
          <stop offset="0" stop-color="#232f3f"/><stop offset=".78" stop-color="#212d3c"/><stop offset=".9" stop-color="#1f5666"/><stop offset=".945" stop-color="#1d4a59"/><stop offset="1" stop-color="#18222d"/>
        </radialGradient>
        <clipPath id="sp-in"><path d="${dome(765, 1245)}"/></clipPath>
      </defs>
      <path d="${dome(821, 1278)}" fill="url(#sp-rim)"/>
      <path d="${dome(770, 1250)}" fill="url(#sp-glow)" stroke="#475a6c" stroke-width="12"/>
      <path class="cyan" d="${arc(speedAngle(0), speedAngle(MAX), 721)}" stroke-width="12"/>
      <path class="cyan" d="${ticks(fives.filter((v) => v % 10), 657)}" stroke-width="9"/>
      <path class="pale" d="${ticks(fives.filter((v) => v % 10 === 0 && v % 20), 657)}" stroke-width="11"/>
      <path class="pale" d="${ticks(fives.filter((v) => v % 20 === 0), 638)}" stroke-width="16"/>
      <g class="labels">${LABELS.map(([v, x, y]) => `<text x="${x}" y="${y + 26}">${v}</text>`).join('')}</g>
      <path class="needle" d="M${CX - 24} 822L${CX - 7} 472A7 7 0 0 1 ${CX + 7} 472L${CX + 24} 822Z"/>
      <text class="digits" x="${CX}" y="684">0</text>
      <text class="unit" x="${CX}" y="749">km/h</text>
      <g clip-path="url(#sp-in)">
        <circle cx="${CX}" cy="${FY}" r="329" fill="#19212c" stroke="#43566a" stroke-width="10"/>
      </g>
      <path class="grey" d="${arc(-38, 38, 277, FY)}" stroke-width="9"/>
      <path class="grey" d="M${at(0, 277, FY)}L${at(0, 231, FY)}" stroke-width="17"/>
      <path class="grey" d="M${at(-26, 277, FY)}L${at(-26, 240, FY)}M${at(26, 277, FY)}L${at(26, 240, FY)}" stroke-width="9"/>
      <path class="empty" d="${arc(-SWING, -38, 277, FY)}M${at(-SWING, 288, FY)}L${at(-SWING, 231, FY)}" stroke-width="13"/>
      <path class="full" d="${arc(38, SWING, 277, FY)}M${at(SWING, 288, FY)}L${at(SWING, 231, FY)}" stroke-width="13"/>
      <text class="half" x="${CX}" y="965">1/2</text>
      <text class="e" x="1067" y="1074">E</text>
      <text class="f" x="1510" y="1074">F</text>
      <path class="pump" d="M1263 1062V1003q0-7 7-7h26q7 0 7 7v59h4v5h-48v-5ZM1270 1004v19h26v-19Z" fill-rule="evenodd"/>
      <path class="hose" d="M1306 1002l14 13v36q0 6-6 6t-6-6v-13q0-6-7-6"/>
      <circle cx="${CX}" cy="${FY}" r="50" fill="#263241" stroke="#3f5064" stroke-width="11"/>
      <path class="tank" d="M${CX - 14} ${FY + 56}L${CX - 6} ${FY - 212}A6 6 0 0 1 ${CX + 6} ${FY - 212}L${CX + 14} ${FY + 56}A14 14 0 0 1 ${CX - 14} ${FY + 56}Z"/>
    </svg>`;
    this.digits = this.el.querySelector('.digits')!;
    this.needle = this.el.querySelector('.needle')!;
    this.tank = this.el.querySelector('.tank')!;
  }

  /** `kmh` to show, null puts the dial away; `fuel` 0 empty .. 1 full, `low` blinks the pump. */
  set(kmh: number | null, fuel = 1, low = false): void {
    this.el.classList.toggle('hidden', kmh === null);
    if (kmh === null) return;
    const v = Math.min(MAX, Math.abs(kmh)), a = Math.round(speedAngle(v) * 2) / 2, f = Math.round(fuelAngle(Math.max(0, Math.min(1, fuel))) * 2) / 2;
    const key = `${Math.round(v)} ${a} ${f} ${low}`;
    if (key === this.shown) return;
    this.shown = key;
    this.digits.textContent = String(Math.round(v));
    this.needle.setAttribute('transform', `rotate(${a} ${CX} ${CY})`);
    this.tank.setAttribute('transform', `rotate(${f} ${CX} ${FY})`);
    this.el.classList.toggle('low', low);
    this.el.setAttribute('aria-label', `${Math.round(v)} km/h, ${Math.round(fuel * 100)}%`);
  }
}
