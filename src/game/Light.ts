// Light gameplay: decided once at startup. On a middle-speed connection or a
// modest device the game keeps its footprint small, so it stays smooth:
// smaller textures in GPU memory, and map tiles asked for earlier with more
// patience. See "Light gameplay rules" in RULE.md.

import { TOUCH } from '../app/device';
import { SaveManager } from './SaveManager';

interface NetInfo {
  effectiveType?: string;
  downlink?: number;
  saveData?: boolean;
}

function detect(): { net: boolean; device: boolean; save: boolean } {
  const c = (navigator as Navigator & { connection?: NetInfo }).connection;
  // Data saver, 2G/3G, or under ~5 Mbit/s: a middle-speed (or worse) link.
  const net = !!c && (!!c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType ?? '') || (c.downlink !== undefined && c.downlink > 0 && c.downlink < 5));
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const { quality } = SaveManager.loadSettings();
  // iPhones do not tell their memory, and Safari closes a page that takes too much.
  const device = (mem !== undefined && mem <= 4) || quality === 'low' || (TOUCH && quality !== 'high');
  return { net, device, save: !!c?.saveData };
}

const d = detect();

export const LIGHT = {
  /** The connection is slow: fetch map tiles sooner and wait longer for them. */
  net: d.net,
  /**
   * Keep textures at half size (a quarter of the memory). Textures are painted
   * on the device, never downloaded, so this follows the device (memory, the
   * quality setting) and Data Saver, not the connection speed.
   */
  textures: d.device || d.save,
};
