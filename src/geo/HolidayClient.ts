// Indonesia's public holidays (tanggal merah), cuti bersama included, from
// tanggalmerah.upset.dev: open, no key. Four of them dress
// up the street; New Year is only celebrated on the cover.

const ENDPOINT = 'https://tanggalmerah.upset.dev/api/holidays?year=';
const TIMEOUT_MS = 4000;

/** Celebrated in the street and on the cover. */
export type Holiday = 'natal' | 'lebaran' | 'imlek' | 'merdeka';
/** Everything the cover knows. */
export type Celebration = Holiday | 'tahunbaru';

export interface HolidayDate {
  /** YYYY-MM-DD. */
  date: string;
  name: string;
}

const KINDS: ReadonlyArray<readonly [RegExp, Celebration]> = [
  [/natal/i, 'natal'],
  [/idul\s?fitri/i, 'lebaran'],
  [/imlek/i, 'imlek'],
  [/kemerdekaan/i, 'merdeka'],
  [/tahun baru.*masehi/i, 'tahunbaru'],
];

export const CELEBRATIONS: readonly Celebration[] = KINDS.map((k) => k[1]);

export function parseHolidays(data: unknown): HolidayDate[] {
  const list = (data as { data?: unknown } | null)?.data;
  if (!Array.isArray(list)) throw new Error('Data hari liburnya nggak valid');
  return (list as HolidayDate[])
    .filter((d) => /^\d{4}-\d\d-\d\d$/.test(d?.date) && typeof d.name === 'string')
    .map(({ date, name }) => ({ date, name }));
}

/** How many days each is celebrated, the first day off included. */
export const LASTS: Record<Celebration, number> = { natal: 5, imlek: 5, merdeka: 2, lebaran: 14, tahunbaru: 1 };

/** Days since 1970 of a calendar date, whatever the time zone. */
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

/**
 * The celebration going on this day by the device's calendar. Each starts on
 * its first date in the list (cuti bersama counts) and lasts LASTS days; when
 * two overlap, the one that began last is shown.
 */
export function holidayOn(list: readonly HolidayDate[], day: Date): Celebration | null {
  const today = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86_400_000;
  const start = new Map<Celebration, number>();
  for (const d of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
    const kind = KINDS.find(([words]) => words.test(d.name))?.[1];
    const n = dayNumber(d.date);
    if (!kind || n > today) continue;
    // Further dates of the same celebration do not start it again.
    if (n >= (start.get(kind) ?? -Infinity) + LASTS[kind]) start.set(kind, n);
  }
  const on = [...start].filter(([kind, n]) => today < n + LASTS[kind]).sort((a, b) => b[1] - a[1]);
  return on[0]?.[0] ?? null;
}

export async function fetchHolidays(year: number): Promise<HolidayDate[]> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT + year, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseHolidays(await res.json());
  } finally {
    clearTimeout(timer);
  }
}
