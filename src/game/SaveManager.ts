// LocalStorage for settings and the saved game (spec §10.5).
// No accounts, no sensitive data, small payloads only.

import { QUALITIES } from './Graphics';
import { appleMac, RELOADED, TOUCH } from '../app/device';
import { LOCATIONS } from '../geo/GeoConfig';
import type { HolidayDate } from '../geo/HolidayClient';
import type { GeoLocation } from '../geo/types';
import type { CityId } from '../geo/Cities';
import { cleanCharacter, DEFAULT_CHARACTER, NO_STYLE, packClothes, type SavedClothes, SHIFT_MINUTES, type CharacterData, unpackClothes } from './Character';
import { CONFIG } from './GameConfig';
import type { SavedLoan } from './BikeRide';
import { cleanRide, type SavedRide } from './CabRide';
import type { ParkingTransaction, Settings, SummaryData } from './types';

const SETTINGS_KEY = 'pas.settings.v1';
// Keys not listed in `pruneOld` are removed from older saves.
/** Where the results were before they moved into the saved game: read once, then removed. */
const OLD_SUMMARY_KEY = 'pas.summary.v1';
const PLAYER_KEY = 'pas.player.v1';
const HOLIDAYS_KEY = 'pas.holidays.v1';
/** In sessionStorage: it lives as long as the tab does. index.html looks at it as well. */
const PAGE_KEY = 'pas.page.v1';
/** What an exported file says it is. */
const EXPORT = { game: 'dua-ribu-bang', version: 1 };

/**
 * The game in progress, kept in `pas.player.v1` so it goes on after the page is opened again.
 * A casual shift (no timer, `timeRemaining` -1) is a saved game: it stays across visits and
 * waits on the main menu, behind Muat Game. A timed shift only survives a refresh of the page; on a fresh visit it is
 * dropped. A refresh in the middle of either goes straight back into it (`LastPage`).
 */
export interface LiveShift extends SavedClothes {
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
  /** Up on a footbridge, ramp or toll road: how high. */
  y?: number;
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
  /** Breath left for running, 0..1, and whether they are still out of it (`Stamina`). */
  stamina?: number;
  spent?: boolean;
  smokes?: { sticks: number; puffs: number };
  /** What there is to eat and drink in the pocket, by name. */
  snacks?: string[];
  /** The clothes they have: the whole outfits (the one the game began in, and bought since) by id, and the pieces bought one by one as `<part>:<id>`. */
  fullAttire?: string[];
  separateOutfit?: string[];
  /** Both in one list, in a game saved before. */
  clothes?: string[];
  /** The spot asked for in the address (?landmark=, ?at=) when this was saved. */
  spot?: string;
  /** Where the attendant was going, as chosen on the map. */
  pin?: { x: number; z: number } | null;
  /** Vehicles taken from their place, the one being driven among them. */
  loans?: SavedLoan[];
  /** The taxi, bajaj, angkot or Jeklungko they are in, on its way. */
  ride?: SavedRide | null;
}

export const lotKey = (l: { lat: number; lon: number }): string => `${l.lat},${l.lon}`;

/** What this tab was showing, to show it again after a refresh; the main menu is none of these. `paused`: since when (ms since 1970). */
export type LastPage =
  | { at: 'shift'; paused: number | null }
  | { at: 'summary'; location: string; summary: SummaryData }
  | { at: 'over'; location: string; why: string };

/** Clicking the browser's own refresh button takes the focus from the game, which pauses it: such a pause does not count. */
const LEAVING_MS = 1000;

/** The page as it was stored, checked; null is the main menu. `opened`: when this page began to load (ms since 1970). */
export function cleanPage(raw: unknown, opened: number): LastPage | null {
  const p = raw as { at?: unknown; paused?: unknown; location?: unknown; why?: unknown; summary?: Partial<SummaryData> } | null;
  if (p?.at === 'shift') return { at: 'shift', paused: Number.isFinite(p.paused) && (p.paused as number) < opened - LEAVING_MS ? (p.paused as number) : null };
  if (typeof p?.location !== 'string' || !LOCATIONS.some((l) => l.id === p.location)) return null;
  if (p.at === 'over' && typeof p.why === 'string') return { at: 'over', location: p.location, why: p.why };
  const s = p.summary;
  if (p.at !== 'summary' || !s || typeof s.title !== 'string') return null;
  const numbers = [s.rating, s.revenue, s.transactions, s.cars, s.motorcycles, s.incidents, s.reputation, s.target, s.targetStage, s.targetCount, s.bonus];
  return numbers.every((n) => Number.isFinite(n) && n! >= 0) && s.rating! <= 3 ? { at: 'summary', location: p.location, summary: s as SummaryData } : null;
}

/** The player's results over all their shifts. */
export interface StoredSummary {
  /** The most money of a timed shift, and how long that shift was: '5 min', '10 min', '15 min' or '30 min' ('' until there is one). */
  bestRevenue: number;
  category: string;
  lastRevenue: number;
  lastRating: number;
  totalSessions: number;
  reputation: number;
}

export const shiftCategory = (minutes: number): string => (minutes > 0 && SHIFT_MINUTES.includes(minutes) ? `${minutes} min` : '');

/** Only known fields, each in its range; what is missing is 0. */
export function cleanSummary(r: Partial<StoredSummary> | null | undefined): StoredSummary {
  const num = (v: unknown, or = 0, most = Number.MAX_SAFE_INTEGER): number => (Number.isFinite(v) ? Math.min(most, Math.max(0, v as number)) : or);
  return {
    bestRevenue: num(r?.bestRevenue),
    category: SHIFT_MINUTES.some((m) => m > 0 && shiftCategory(m) === r?.category) ? r!.category! : '',
    lastRevenue: num(r?.lastRevenue),
    lastRating: num(r?.lastRating, 0, 5),
    totalSessions: Math.floor(num(r?.totalSessions)),
    reputation: num(r?.reputation, CONFIG.player.startReputation, 100),
  };
}

/**
 * Everything about the player in one place (`pas.player.v1`): who they are, where they last were,
 * and the game in progress. RULE.md: anything new on the attendant gets a field here.
 */
export interface PlayerSave {
  name: string;
  outfit: string;
  /** Their haircut; `none` until they have been to a barber. */
  hairStyle: string;
  /** What colour the barber made it. */
  hairColor: string;
  /** Shift length last chosen; 0 = casual, no timer. */
  minutes: number;
  /** Their results so far. */
  summary: StoredSummary;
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
    summary: cleanSummary(raw?.summary),
    location: typeof raw?.location === 'string' && LOCATIONS.some((l) => l.id === raw!.location) ? raw.location : null,
    shift: validShift(raw?.shift) ? raw!.shift! : null,
    savedAt: Number.isFinite(raw?.savedAt) ? raw!.savedAt! : 0,
  };
}

/**
 * The saved casual game in the text inside an exported file (SaveFile), or null when it is not one. It may come from another
 * version of the game: only known fields are taken, each of its own type.
 */
export function readExport(text: string): PlayerSave | null {
  let file: { game?: unknown; version?: unknown; player?: Partial<PlayerSave> } | null = null;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  const p = file?.player, s = p?.shift;
  if (file?.game !== EXPORT.game || file.version !== EXPORT.version || !p || !validShift(s) || !isCasual(s)) return null;
  const num = (v: unknown, or = 0, most = Number.MAX_SAFE_INTEGER): number => (Number.isFinite(v) ? Math.min(most, Math.max(0, v as number)) : or);
  const any = (v: unknown): number | undefined => (Number.isFinite(v) ? (v as number) : undefined);
  const str = (v: unknown): string | undefined => (typeof v === 'string' ? v.slice(0, 100) : undefined);
  const list = <T extends object>(v: T[] | undefined): T[] => (Array.isArray(v) ? v.filter((o) => !!o && typeof o === 'object') : []);
  return {
    ...cleanCharacter(p),
    summary: cleanSummary(p.summary),
    location: s.location,
    savedAt: num(p.savedAt),
    shift: {
      location: s.location, lat: any(s.lat), lon: any(s.lon), city: str(s.city) as CityId | undefined, lot: str(s.lot),
      x: s.x, z: s.z, heading: any(s.heading) ?? 0, timeRemaining: -1, elapsed: num(s.elapsed), revenue: num(s.revenue),
      transactions: list(s.transactions).map((t) => ({
        id: str(t.id) ?? '', vehicleId: str(t.vehicleId) ?? '', vehicleType: t.vehicleType === 'motorcycle' ? 'motorcycle' : 'car', bayId: str(t.bayId) ?? '',
        amount: num(t.amount), tip: num(t.tip), startedAt: num(t.startedAt), paidAt: num(t.paidAt), status: t.status === 'cancelled' || t.status === 'refunded' ? t.status : 'paid',
      })),
      reputation: num(s.reputation, 50, 100), risk: num(s.risk, 0, 100), incidents: Math.floor(num(s.incidents)), flashlight: s.flashlight === true,
      blood: any(s.blood), stamina: num(s.stamina, 1, 1), spent: s.spent === true, smokes: { sticks: Math.floor(num(s.smokes?.sticks)), puffs: Math.floor(num(s.smokes?.puffs)) },
      snacks: Array.isArray(s.snacks) ? s.snacks.filter((x: unknown) => typeof x === 'string').slice(0, 99) : [],
      ...packClothes(unpackClothes(s, cleanCharacter(p))), spot: str(s.spot),
      pin: s.pin && Number.isFinite(s.pin.x) && Number.isFinite(s.pin.z) ? { x: s.pin.x, z: s.pin.z } : null,
      ride: cleanRide(s.ride),
      loans: list(s.loans).filter((o) => typeof o.key === 'string' && typeof o.plate === 'string').map((o) => ({
        key: o.key, color: num(o.color), plate: o.plate.slice(0, 20), skin: num(o.skin), x: o.x, z: o.z, h: o.h, ridden: o.ridden === true,
        hits: Array.isArray(o.hits) && o.hits.length === 3 && o.hits.every(Number.isFinite) ? o.hits : undefined, fuel: any(o.fuel) === undefined ? undefined : num(o.fuel, 1, 1),
      })),
    },
  };
}

function writePlayer(change: Partial<PlayerSave>): void {
  try {
    localStorage.setItem(PLAYER_KEY, JSON.stringify({ ...readPlayer(), ...change, savedAt: Date.now() }));
  } catch {
    /* storage full or unavailable: ignore */
  }
}

/** A shift without a timer: the casual game, kept as a saved game. */
export const isCasual = (s: LiveShift): boolean => s.timeRemaining < 0;

export const DEFAULT_SETTINGS: Settings = {
  volume: 80,
  sensitivity: 100,
  invertY: false,
  reducedMotion: false,
  quality: 'medium',
};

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

  loadSummary(): StoredSummary {
    return readPlayer().summary;
  },

  saveSummary(s: StoredSummary): void {
    writePlayer({ summary: cleanSummary(s) });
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

  /** What to show again after a refresh of this tab; null for the main menu, and always when the page is opened anew. */
  loadPage(): LastPage | null {
    if (!RELOADED) return null;
    try {
      return cleanPage(JSON.parse(sessionStorage.getItem(PAGE_KEY) ?? 'null'), Date.now() - performance.now());
    } catch {
      return null;
    }
  },

  /** Null: on the main menu. */
  savePage(p: LastPage | null): void {
    try {
      if (p) sessionStorage.setItem(PAGE_KEY, JSON.stringify(p));
      else sessionStorage.removeItem(PAGE_KEY);
    } catch {
      /* storage unavailable: a refresh opens the menu */
    }
  },

  /** The game in progress, timed or casual, to go straight back into after a refresh. */
  loadLive(): LiveShift | null {
    return readPlayer().shift;
  },

  /** The saved casual game, whatever way the page was opened. */
  loadCasual(): LiveShift | null {
    const s = readPlayer().shift;
    return s && isCasual(s) ? s : null;
  },

  /** What to tell about the saved casual game, if there is one. */
  savedGame(): { name: string; location: GeoLocation; revenue: number; savedAt: number } | null {
    const p = readPlayer(), s = this.loadCasual();
    return s && { name: p.name, location: LOCATIONS.find((l) => l.id === s.location)!, revenue: s.revenue, savedAt: p.savedAt };
  },

  /** Everything about the player and their saved casual game, as the text inside an exported file; null without one. */
  exportPlayer(): string | null {
    if (!this.loadCasual()) return null;
    return JSON.stringify({ ...EXPORT, exportedAt: new Date().toISOString(), player: readPlayer() });
  },

  /** Take over an exported saved game in place of whatever is saved here; false when the text is not one. */
  importPlayer(text: string): boolean {
    const p = readExport(text);
    if (!p) return false;
    writePlayer(p);
    return !!this.loadCasual(); // not so when nothing can be stored
  },

  saveLive(s: LiveShift): void {
    writePlayer({ shift: s });
  },

  /** The results of an older version go into the saved game, unless it has its own already. `pruneOld` then removes their key. */
  moveSummary(): void {
    try {
      const old = localStorage.getItem(OLD_SUMMARY_KEY), p = readPlayer();
      if (old && !p.summary.totalSessions) localStorage.setItem(PLAYER_KEY, JSON.stringify({ ...p, summary: cleanSummary(JSON.parse(old)) }));
    } catch {
      /* unreadable, or storage unavailable */
    }
  },

  /** Remove saved keys from older versions of the game; returns how many. */
  pruneOld(): number {
    const known = new Set([SETTINGS_KEY, PLAYER_KEY, HOLIDAYS_KEY, PAGE_KEY, 'pas.lang', 'pas.maprest.v1']);
    let n = 0;
    this.moveSummary();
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
   * A new casual game: every value of `pas.player.v1` goes, and only the results so far, the name, outfit and shift length
   * just chosen on the start screen, and the place it starts at, are written again.
   */
  resetPlayer(c: CharacterData, at: GeoLocation): void {
    const { summary } = readPlayer(); // the player's own, whatever game it was set in
    try {
      localStorage.removeItem(PLAYER_KEY);
    } catch {
      /* storage unavailable */
    }
    writePlayer({ ...cleanCharacter(c), hairStyle: NO_STYLE, hairColor: DEFAULT_CHARACTER.hairColor, summary, location: at.id, shift: null });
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
};
