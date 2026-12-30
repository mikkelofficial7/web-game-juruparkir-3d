import { language } from '../i18n';

export const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

export const randRange = (a: number, b: number): number => a + Math.random() * (b - a);

// Frame-rate independent exponential approach ("damp"). `lambda` ~ responsiveness.
export const damp = (a: number, b: number, lambda: number, dt: number): number =>
  lerp(a, b, 1 - Math.exp(-lambda * dt));

export function formatRupiah(n: number): string {
  // A debt reads "-Rp 3.500".
  const v = Math.round(n);
  return (v < 0 ? '-Rp ' : 'Rp ') + Math.abs(v).toLocaleString(language() === 'en' ? 'en-US' : 'id-ID');
}

// minutes-since-midnight -> "HH:MM"
export function formatClock(minutes: number): string {
  const total = Math.floor(minutes) % (24 * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return m + ':' + String(s % 60).padStart(2, '0');
}

let _idCounter = 0;
export const nextId = (prefix: string): string => `${prefix}-${++_idCounter}`;
