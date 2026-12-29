// LocalStorage for settings + the latest session summary (spec §10.5).
// No accounts, no sensitive data, small payloads only.

import { QUALITIES } from './Graphics';
import { INSTALLED, TOUCH } from '../app/device';
import { LOCATIONS } from '../geo/GeoConfig';
import type { HolidayDate } from '../geo/HolidayClient';
import type { GeoLocation } from '../geo/types';
import type { CityId } from '../geo/Cities';
import { cleanCharacter, DEFAULT_CHARACTER, type CharacterData } from './Character';
import type { SavedLoan } from './BikeRide';
import type { ParkingTransaction, Settings } from './types';

const SETTINGS_KEY = 'pas.settings.v1';
// v2 and up: one of Jakarta's five cities is played in. What was saved before that is removed (`pruneOld`).
const SUMMARY_KEY = 'pas.summary.v2';
const LOCATION_KEY = 'pas.location.v3';
const CHARACTER_KEY = 'pas.character.v1';
const LIVE_KEY = 'pas.live.v2'; // index.html looks at it too
const HOLIDAYS_KEY = 'pas.holidays.v1';

/**
 * A shift in progress, kept for this browser tab only (sessionStorage), so a
 * page refresh goes straight back into play instead of the main menu. The
 * installed game keeps it in localStorage: a phone closes apps in the background.
 */
export interface LiveShift {
  location: string;
  /** The city the attendant was in: perhaps not the one they started from. */
  city?: CityId | null;
  /** Where the lot was (`lotKey`): x, z and the loans are measured from it. */
  lot?: string;
  x: number;
  z: number;
  heading: number;
  timeRemaining: number;
  elapsed: number;
  revenue: number;
  transactions: ParkingTransaction[];
  reputation: number;
  risk: number;
  incidents: number;
  flashlight?: boolean;
  /** What is left of the ten hits by vehicles, and of the cigarettes. */
  blood?: number;
  smokes?: { sticks: number; puffs: number };
  /** The spot asked for in the address (?landmark=, ?at=) when this was saved. */
  spot?: string;
  /** Where the attendant was going, as chosen on the map. */
  pin?: { x: number; z: number } | null;
  /** Vehicles taken from their place, the one being driven among them. */
  loans?: SavedLoan[];
}

export const lotKey = (l: { lat: number; lon: number }): string => `${l.lat},${l.lon}`;

const liveStore = (): Storage => (INSTALLED ? localStorage : sessionStorage);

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
      if (!raw) return { ...DEFAULT_SETTINGS, ...(TOUCH ? { quality: 'low' as const } : {}) }; // phones: smooth first
      // Hidden options must not stay "on" from an earlier visit: invert-Y, and less motion on phones and tablets.
      const saved = JSON.parse(raw) as Settings;
      if (!QUALITIES.includes(saved.quality)) saved.quality = TOUCH ? 'low' : 'medium';
      return { ...DEFAULT_SETTINGS, ...saved, invertY: false, ...(TOUCH ? { reducedMotion: false } : {}) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },

  /** Whether the player ever changed a setting. */
  hasSettings(): boolean {
    try {
      return localStorage.getItem(SETTINGS_KEY) !== null;
    } catch {
      return false;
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

  /** The public holidays of a year, as last fetched. */
  loadHolidays(year: number): HolidayDate[] {
    try {
      const s = JSON.parse(localStorage.getItem(HOLIDAYS_KEY) ?? 'null') as { year: number; list: HolidayDate[] } | null;
      return s?.year === year && Array.isArray(s.list) ? s.list : [];
    } catch {
      return [];
    }
  },

  saveHolidays(year: number, list: HolidayDate[]): void {
    try {
      localStorage.setItem(HOLIDAYS_KEY, JSON.stringify({ year, list }));
    } catch {
      /* ignore */
    }
  },

  loadLive(): LiveShift | null {
    try {
      const raw = liveStore().getItem(LIVE_KEY);
      const s = raw ? (JSON.parse(raw) as LiveShift) : null;
      return s && LOCATIONS.some((l) => l.id === s.location) && [s.x, s.z, s.timeRemaining].every(Number.isFinite) ? s : null;
    } catch {
      return null;
    }
  },

  saveLive(s: LiveShift): void {
    try {
      liveStore().setItem(LIVE_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  },

  /** Remove saved keys from older versions of the game; returns how many. */
  pruneOld(): number {
    const known = new Set([SETTINGS_KEY, SUMMARY_KEY, LOCATION_KEY, CHARACTER_KEY, LIVE_KEY, HOLIDAYS_KEY, 'pas.lang', 'pas.maprest.v1']);
    let n = 0;
    try {
      for (const store of [localStorage, sessionStorage]) {
        for (const k of Object.keys(store)) {
          if (k.startsWith('pas.') && !known.has(k)) {
            store.removeItem(k);
            n++;
          }
        }
      }
    } catch {
      /* storage unavailable */
    }
    return n;
  },

  clearLive(): void {
    try {
      liveStore().removeItem(LIVE_KEY);
    } catch {
      /* ignore */
    }
  },

  loadCharacter(): CharacterData {
    try {
      const raw = localStorage.getItem(CHARACTER_KEY);
      return cleanCharacter(raw ? JSON.parse(raw) : DEFAULT_CHARACTER);
    } catch {
      return { ...DEFAULT_CHARACTER };
    }
  },

  saveCharacter(c: CharacterData): void {
    try {
      localStorage.setItem(CHARACTER_KEY, JSON.stringify(cleanCharacter(c)));
    } catch {
      /* ignore */
    }
  },

  hasSummary(): boolean {
    return this.loadSummary() !== null;
  },
};
