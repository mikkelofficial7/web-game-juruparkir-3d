// Which celebration it is today: asked once a day at most, when the game opens.
// The year's list is kept, so the street is dressed up without a connection too.

import { CELEBRATIONS, fetchHolidays, holidayOn, type Celebration, type Holiday } from '../geo/HolidayClient';
import { SaveManager } from './SaveManager';

/** Said as a shift opens. */
export const GREETING: Record<Holiday, string> = {
  natal: 'Selamat Hari Natal!',
  lebaran: 'Selamat Idul Fitri, mohon maaf lahir dan batin!',
  imlek: 'Gong Xi Fa Cai, selamat Tahun Baru Imlek!',
  merdeka: 'Dirgahayu Republik Indonesia, merdeka!',
};

let asked: { day: string; answer: Promise<Celebration | null> } | null = null;

async function ask(now: Date): Promise<Celebration | null> {
  // To look at a celebration on any other day: ?perayaan=natal, lebaran, imlek, merdeka or tahunbaru.
  const wish = new URLSearchParams(location.search).get('perayaan');
  const preview = CELEBRATIONS.find((h) => h === wish);
  if (preview) return preview;
  const year = now.getFullYear();
  try {
    const list = await fetchHolidays(year);
    SaveManager.saveHolidays(year, list);
    return holidayOn(list, now);
  } catch (err) {
    console.warn('[libur]', err);
    return holidayOn(SaveManager.loadHolidays(year), now);
  }
}

export function todaysHoliday(now = new Date()): Promise<Celebration | null> {
  const day = now.toDateString();
  if (asked?.day !== day) asked = { day, answer: ask(now) };
  return asked.answer;
}
