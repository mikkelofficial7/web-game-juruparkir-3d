// LocalStorage for settings + the latest session summary (spec §10.5).
// No accounts, no sensitive data, small payloads only.

import { QUALITIES } from './Graphics';
import { appleMac, TOUCH } from '../app/device';
import { LOCATIONS } from '../geo/GeoConfig';
import type { HolidayDate } from '../geo/HolidayClient';
import type { GeoLocation } from '../geo/types';
import type { CityId } from '../geo/Cities';
import { cleanCharacter, DEFAULT_CHARACTER, type CharacterData } from './Character';
import type { SavedLoan } from './BikeRide';
import type { ParkingTransaction, Settings } from './types';

const SETTINGS_KEY = 'pas.settings.v1';
// Keys not listed in `pruneOld` are removed from older saves.
const SUMMARY_KEY = 'pas.summary.v1';
const PLAYER_KEY = 'pas.player.v1'; // index.html looks at it too
const HOLIDAYS_KEY = 'pas.holidays.v1';

/**
 * The game in progress, kept in `pas.player.v1` so it goes on after the page is opened again.
 * A casual shift (no timer, `timeRemaining` -1) is a saved game: it stays across visits and
 * through the main menu. A timed shift only survives a refresh of the page on a computer; on a
 * fresh visit, and whenever the game is opened on a phone or tablet, it is dropped.
 */
export interface LiveShift {
  location: string;
  /** Where the attendant stood on the globe: still right after an update moves the lot. */
  lat?: number;
  lon?: number;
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

/**
 * Everything about the player in one place (`pas.player.v1`): who they are, where they last were,
 * and the game in progress. RULE.md: anything new on the attendant gets a field here.
 */
export interface PlayerSave {
  name: string;
  outfit: string;
  /** Shift length last chosen; 0 = casual, no timer. */
  minutes: number;
  /** The location last played. */
  location: string | null;
  /** The game in progress, if any. */
  shift: LiveShift | null;
  /** When this was written (ms since 1970). */
  savedAt: number;
}

const validShift = (s: LiveShift | null | undefined): s is LiveShift =>
  !!s && typeof s === 'object' && LOCATIONS.some((l) => l.id === s.location) && [s.x, s.z, s.timeRemaining].every(Number.isFinite);

function readPlayer(): PlayerSave {
  let raw: Partial<PlayerSave> | null = null;
  try {
    raw = JSON.parse(localStorage.getItem(PLAYER_KEY) ?? 'null') as Partial<PlayerSave> | null;
  } catch {
    /* unreadable: start afresh */
  }
  const c = cleanCharacter(raw ?? DEFAULT_CHARACTER);
  return {
    ...c,
    location: typeof raw?.location === 'string' && LOCATIONS.some((l) => l.id === raw!.location) ? raw.location : null,
    shift: validShift(raw?.shift) ? raw!.shift! : null,
    savedAt: Number.isFinite(raw?.savedAt) ? raw!.savedAt! : 0,
  };
}

function writePlayer(change: Partial<PlayerSave>): void {
  try {
    localStorage.setItem(PLAYER_KEY, JSON.stringify({ ...readPlayer(), ...change, savedAt: Date.now() }));
  } catch {
    /* storage full or unavailable: ignore */
  }
}

/** The page was refreshed (or come back to), not opened anew. */
export const RELOADED = (() => {
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return nav?.type === 'reload' || nav?.type === 'back_forward';
  } catch {
    return false;
  }
})();

/** A shift without a timer: the casual game, kept as a saved game. */
export const isCasual = (s: LiveShift): boolean => s.timeRemaining < 0;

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
      if (!raw) return { ...DEFAULT_SETTINGS, ...(appleMac() ? { quality: 'high' as const } : {}) }; // a weak device goes to Low once its hardware is known (UIManager.hardwareKnown)
      // Hidden options must not stay "on" from an earlier visit: invert-Y, and less motion on phones and tablets.
      const saved = JSON.parse(raw) as Settings;
      if (!QUALITIES.includes(saved.quality)) saved.quality = DEFAULT_SETTINGS.quality;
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
    const id = readPlayer().location;
    return LOCATIONS.find((l) => l.id === id) ?? LOCATIONS[0];
  },

  saveLocation(l: GeoLocation): void {
    writePlayer({ location: l.id });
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

  /** The game to go on with on a computer: a casual one always, a timed one only after a refresh. */
  loadLive(): LiveShift | null {
    const s = readPlayer().shift;
    if (!s) return null;
    if (isCasual(s) || RELOADED) return s;
    writePlayer({ shift: null }); // a timed shift from an earlier visit is over
    return null;
  },

  /** The saved casual game, whatever way the page was opened. */
  loadCasual(): LiveShift | null {
    const s = readPlayer().shift;
    return s && isCasual(s) ? s : null;
  },

  saveLive(s: LiveShift): void {
    writePlayer({ shift: s });
  },

  /** Remove saved keys from older versions of the game; returns how many. */
  pruneOld(): number {
    const known = new Set([SETTINGS_KEY, SUMMARY_KEY, PLAYER_KEY, HOLIDAYS_KEY, 'pas.lang', 'pas.maprest.v1']);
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

  /**
   * A new casual game: every value of `pas.player.v1` goes, and only the name, outfit and shift length
   * just chosen on the start screen, and the place it starts at, are written again.
   */
  resetPlayer(c: CharacterData, at: GeoLocation): void {
    try {
      localStorage.removeItem(PLAYER_KEY);
    } catch {
      /* storage unavailable */
    }
    writePlayer({ ...cleanCharacter(c), location: at.id, shift: null });
  },

  /** The game in progress is over (lost, finished or replaced). */
  clearLive(): void {
    if (readPlayer().shift) writePlayer({ shift: null });
  },

  /** Back on the main menu: a timed shift ends there, a casual one is kept to go on with. */
  clearTimed(): void {
    const s = readPlayer().shift;
    if (s && !isCasual(s)) writePlayer({ shift: null });
  },

  loadCharacter(): CharacterData {
    return cleanCharacter(readPlayer());
  },

  saveCharacter(c: CharacterData): void {
    writePlayer(cleanCharacter(c));
  },

  hasSummary(): boolean {
    return this.loadSummary() !== null;
  },
};
