// The four graphics presets: what each one draws, how it is fitted to the
// device it runs on, and which one suits that device. Plain data and pure
// functions; SceneManager, World and PropRenderer read the preset in use.
// None of it touches the simulation: traffic, people, collision and money are
// the same in every preset.

import type { Quality } from './types';

export const QUALITIES: readonly Quality[] = ['low', 'medium', 'high', 'ultra'];

export interface Preset {
  /** Most screen pixels drawn per CSS pixel. */
  dpr: number;
  /** At least this many, also on a screen that has fewer: finer edges. */
  least: number;
  /** Most pixels drawn in all: phones range from 1x to 4x screens. */
  pixels: number;
  /** Side of the shadow map (px; 0: no shadows at all), and how far from the player it reaches (m). */
  shadow: number;
  shadowRange: number;
  /** View distance (m). */
  far: number;
  /** Texture size as a share of the painted original, and sharpness at a slant. */
  textures: number;
  anisotropy: number;
  /** Blur of the sky mirrored in glass, paint and water, and whether clouds are in it. */
  mirrorBlur: number;
  mirrorClouds: boolean;
  /** Real lights carried by the nearest street lamps after dark. */
  lamps: number;
  /** Weeds: share drawn (above 1: extra tufts). */
  weeds: number;
  /** Street props: reach of the full models and of the small things, against the normal. */
  props: number;
  /** Windows, pipes and other facade detail up to here (m). */
  facades: number;
  /** Samples of the ambient occlusion; 0 leaves it out. */
  ao: number;
  /** Glow round bright lights. */
  bloom: boolean;
  /** The finer shaders of objects (FineShading). */
  fine: boolean;
  /** Frames a second at most: a fast screen would only warm the phone, which then slows down. */
  fps: number;
  /** Shadows are drawn anew once in so many frames. */
  shadowEvery: number;
  /** People nearer than this move in every frame, others in every second or fourth (m). */
  lively: number;
}

// LOCKED (RULE.md 10a): no value here changes unless the owner asks for it; a test holds them.
const COMPUTER: Record<Quality, Preset> = {
  low: { dpr: 1, least: 0, pixels: Infinity, shadow: 1024, shadowRange: 26, far: 230, textures: 0.5, anisotropy: 2, mirrorBlur: 0.25, mirrorClouds: false, lamps: 2, weeds: 0.35, props: 0.6, facades: 55, ao: 0, bloom: false, fine: false, fps: Infinity, shadowEvery: 2, lively: 20 },
  medium: { dpr: 1.5, least: 0, pixels: Infinity, shadow: 2048, shadowRange: 38, far: 330, textures: 0.75, anisotropy: 4, mirrorBlur: 0.08, mirrorClouds: false, lamps: 3, weeds: 0.7, props: 0.85, facades: 75, ao: 0, bloom: false, fine: false, fps: Infinity, shadowEvery: 1, lively: 35 },
  high: { dpr: 2, least: 0, pixels: Infinity, shadow: 4096, shadowRange: 48, far: 370, textures: 1, anisotropy: 8, mirrorBlur: 0.03, mirrorClouds: false, lamps: 4, weeds: 1, props: 1, facades: 100, ao: 12, bloom: false, fine: false, fps: Infinity, shadowEvery: 1, lively: 60 },
  ultra: { dpr: 3, least: 1.5, pixels: Infinity, shadow: 8192, shadowRange: 70, far: 400, textures: 1, anisotropy: 16, mirrorBlur: 0, mirrorClouds: true, lamps: 6, weeds: 2, props: 1.5, facades: 150, ao: 20, bloom: true, fine: true, fps: Infinity, shadowEvery: 1, lively: 150 },
};
// Phones and tablets: a pixel budget instead of a fixed ratio, shorter views and
// smaller shadows, and no full-screen effects (they draw the street again).
// Sedang is what was seen to hold 60 on an upper-middle phone (Galaxy S22:
// Snapdragon 8 Gen 1, Adreno 730); Rendah is half of it in pixels, view and
// detail, for weaker ones. A phone screen in landscape is about 0.3 M CSS pixels,
// so Sedang draws it at about 1x. Neither has sun shadows (the shadow pass draws the
// street a second time) or real lamp lights (every pixel of the street pays for each).
const MOBILE: Record<Quality, Preset> = {
  low: { ...COMPUTER.low, dpr: 0.71, pixels: 0.16e6, shadow: 0, shadowRange: 8, far: 70, textures: 0.25, anisotropy: 1, lamps: 0, weeds: 0.1, props: 0.2, facades: 18, fps: 60, shadowEvery: 2, lively: 5 },
  medium: { ...COMPUTER.low, dpr: 1, pixels: 0.32e6, shadow: 0, shadowRange: 16, far: 140, textures: 0.5, anisotropy: 1, lamps: 0, weeds: 0.2, props: 0.4, facades: 35, fps: 60, shadowEvery: 2, lively: 10 },
  high: { ...COMPUTER.high, dpr: 1.75, pixels: 0.95e6, shadow: 1536, shadowRange: 30, far: 250, textures: 0.75, anisotropy: 4, lamps: 2, weeds: 0.7, props: 0.75, facades: 65, ao: 0, shadowEvery: 2, lively: 28 },
  ultra: { ...COMPUTER.ultra, dpr: 2.25, least: 0, pixels: 1.6e6, shadow: 2048, shadowRange: 40, far: 330, anisotropy: 8, lamps: 3, weeds: 1.2, props: 1, facades: 90, ao: 0, bloom: false, fine: false, shadowEvery: 1, lively: 60 },
};

/** What the browser tells about the hardware. */
export interface Hardware {
  touch: boolean;
  /** Name of the graphics chip, as far as the browser gives it. */
  gpu: string;
  /** GB, at most 8 (browsers stop there); undefined where it is not told (Safari, Firefox). */
  memory?: number;
  cores: number;
  maxTexture: number;
  maxAnisotropy: number;
  /** Can draw into the high-range buffers that full-screen effects need. */
  floatBuffers: boolean;
  /** Data Saver is on. */
  saveData?: boolean;
}

/** The preset as this device can run it: what it cannot do or hold is lowered or left out. */
export function fitted(q: Quality, h: Hardware): Preset {
  const p = { ...(h.touch ? MOBILE : COMPUTER)[q] };
  const little = h.memory !== undefined && h.memory <= 4;
  const some = h.memory !== undefined && h.memory < 8;
  p.shadow = Math.min(p.shadow, h.maxTexture, little ? 2048 : some ? 4096 : Infinity);
  p.anisotropy = Math.min(p.anisotropy, h.maxAnisotropy);
  // The smallest phones: little enough that the browser does not close the game.
  if (h.memory !== undefined && h.memory <= 2) [p.textures, p.shadow] = [Math.min(p.textures, 0.35), Math.min(p.shadow, 1024)];
  if (little || h.saveData) p.textures = Math.min(p.textures, 0.5);
  if (!h.floatBuffers || little) {
    p.ao = 0;
    p.bloom = false;
  }
  if (little) p.least = 0;
  return p;
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software/i;

/** The preset that suits this device. A suggestion only: every preset can be chosen on every device. */
export function recommend(h: Hardware): Quality {
  const g = h.gpu;
  if (SOFTWARE.test(g) || (h.memory !== undefined && h.memory <= 4) || h.cores <= 2) return 'low';
  if (h.touch) {
    const adreno = Number(/Adreno\D*(\d{3})/i.exec(g)?.[1] ?? 0);
    const mali = Number(/Mali-G(\d{2,3})/i.exec(g)?.[1] ?? 0);
    if (adreno >= 830 || /Immortalis-G9/i.test(g)) return 'ultra';
    // Adreno 730 (Snapdragon 8 Gen 1) is fast at first but slows down once warm: Sedang.
    if (adreno >= 740 || /Immortalis|Xclipse/i.test(g) || mali >= 710 || /Apple M\d/.test(g)) return 'high';
    // An iPhone or iPad only says "Apple GPU".
    if (adreno >= 640 || (mali >= 76 && mali < 100) || mali >= 610 || /Apple/.test(g)) return 'medium';
    return 'low';
  }
  if (/RTX\s*[2-9]0[789]0|RX\s*(6[89]|7[89]|90)\d{2}|Apple M\d+ (Max|Ultra)/i.test(g)) return 'ultra';
  if (/RTX|GTX\s*1[06][6-8]0|RX\s*[5-9]\d{2,3}|Radeon Pro|\bArc\b|Apple M\d/i.test(g)) return 'high';
  return 'medium'; // built-in graphics, or a browser that does not tell
}

/** How each preset is described to the player; scores are out of 4. */
export const ABOUT: Record<Quality, { name: string; aim: string; device: string; picture: number; load: number; power: number }> = {
  low: { name: 'Rendah', aim: 'Utamakan performa', device: 'HP kelas pemula dan perangkat dengan memori kecil', picture: 1, load: 1, power: 1 },
  medium: { name: 'Sedang', aim: 'Seimbang', device: 'HP kelas menengah dan laptop biasa', picture: 2, load: 2, power: 2 },
  high: { name: 'Tinggi', aim: 'Gambar lebih bagus', device: 'HP flagship, laptop gaming, dan komputer yang kuat', picture: 3, load: 3, power: 3 },
  ultra: { name: 'Ultra', aim: 'Gambar terbaik', device: 'HP gaming premium dan PC dengan kartu grafis kencang', picture: 4, load: 4, power: 4 },
};

let hardware: Hardware | null = null;
let quality: Quality = 'medium';
let now: Preset = COMPUTER.medium;

/** The graphics in use, for whatever draws. */
export const GRAPHICS = {
  get now(): Preset {
    return now;
  },
  /** The preset chosen. */
  get quality(): Quality {
    return quality;
  },
  /** Share of the view that is left while the device cannot keep up. */
  reach: 1,
  /** How far one sees on a clear day (m). */
  get view(): number {
    return now.far * this.reach;
  },
  /** Null until the renderer has looked. */
  get hardware(): Hardware | null {
    return hardware;
  },
  detect(h: Hardware): void {
    hardware = h;
    this.use(quality);
  },
  use(q: Quality): void {
    quality = q;
    now = hardware ? fitted(q, hardware) : COMPUTER[q];
  },
};
