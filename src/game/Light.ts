// Light gameplay: decided once at startup. On a middle-speed connection or a
// modest device the game keeps its footprint small, so it stays smooth:
// smaller textures in GPU memory, and map tiles asked for earlier with more
// patience. See "Light gameplay rules" in RULE.md.

import { TOUCH } from '../app/device';
import { fitted } from './Graphics';
import { SaveManager } from './SaveManager';
import type { Quality } from './types';

interface NetInfo {
  effectiveType?: string;
  downlink?: number;
  saveData?: boolean;
}

const c = (navigator as Navigator & { connection?: NetInfo }).connection;
// Data saver, 2G/3G, or under ~5 Mbit/s: a middle-speed (or worse) link.
const net = !!c && (!!c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType ?? '') || (c.downlink !== undefined && c.downlink > 0 && c.downlink < 5));
const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;

/** Textures are painted before play, so they follow the preset the game was opened with. */
const textures = (q: Quality) => fitted(q, { touch: TOUCH, gpu: '', memory, cores: 4, maxTexture: 4096, maxAnisotropy: 16, floatBuffers: true, saveData: !!c?.saveData });
const start = textures(SaveManager.loadSettings().quality);

export const LIGHT = {
  /** The connection is slow: fetch map tiles sooner and wait longer for them. */
  net,
  /**
   * Size of the textures kept in GPU memory, as a share of the painted
   * original. They are never downloaded, so this follows the preset, the
   * memory and Data Saver, not the connection speed.
   */
  share: start.textures,
  anisotropy: start.anisotropy,
  /** Textures at half size or less: other things are kept small too. */
  small: start.textures <= 0.5,
  /** Whether choosing this preset only shows its textures once the game is opened again. */
  reopen: (q: Quality): boolean => textures(q).textures !== start.textures || textures(q).anisotropy !== start.anisotropy,
};
