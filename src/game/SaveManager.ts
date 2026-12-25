// LocalStorage for settings + the latest session summary (spec §10.5).
// No accounts, no sensitive data, small payloads only.

import { LOCATIONS } from '../geo/GeoConfig';
import type { GeoLocation } from '../geo/types';
import type { Settings } from './types';

const SETTINGS_KEY = 'pas.settings.v1';
const SUMMARY_KEY = 'pas.summary.v1';
const LOCATION_KEY = 'pas.location.v2';

export const DEFAULT_SETTINGS: Settings = {
  volume: 80,
  sensitivity: 100,
  invertY: false,
  reducedMotion: false,
  quality: 'medium',
};

export interface StoredSummary {
  bestRevenue: number;
  lastRevenue: number;
  lastRating: number;
  totalSessions: number;
  reputation: number;
}

export const SaveManager = {
  loadSettings(): Settings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      // The invert-Y option is hidden, so a previously saved "on" must not stick.
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw), invertY: false };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },

  saveSettings(s: Settings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch {
      /* storage unavailable — ignore */
    }
  },

  loadSummary(): StoredSummary | null {
    try {
      const raw = localStorage.getItem(SUMMARY_KEY);
      return raw ? (JSON.parse(raw) as StoredSummary) : null;
    } catch {
      return null;
    }
  },

  saveSummary(s: StoredSummary): void {
    try {
      localStorage.setItem(SUMMARY_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  },

  loadLocation(): GeoLocation {
    try {
      const id = localStorage.getItem(LOCATION_KEY);
      return LOCATIONS.find((l) => l.id === id) ?? LOCATIONS[0];
    } catch {
      return LOCATIONS[0];
    }
  },

  saveLocation(l: GeoLocation): void {
    try {
      localStorage.setItem(LOCATION_KEY, l.id);
    } catch {
      /* ignore */
    }
  },

  hasSummary(): boolean {
    return this.loadSummary() !== null;
  },
};
