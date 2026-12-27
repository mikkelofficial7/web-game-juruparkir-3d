// The weather now at a point on the map, from BMKG, Indonesia's weather service:
// open data, no key, credited in Tentang. It is a forecast in steps of
// 3 hours per kelurahan; the step closest to now counts. Only the attendant's
// place in the game is looked up, never where the player is.

import { KELURAHAN } from './GeoConfig';

// The published address (api.bmkg.go.id/publik/prakiraan-cuaca?adm4=...) redirects
// here, but that redirect lacks the CORS header, so browsers refuse to follow it.
const ENDPOINT = 'https://www.bmkg.go.id/publik/cuaca/';
const TIMEOUT_MS = 10_000;
/** A forecast further from now than this (ms) says nothing about now. */
const TOO_FAR = 3 * 3600_000;

export type WeatherIcon = 'sun' | 'part' | 'cloud' | 'fog' | 'rain' | 'storm';

export interface Weather {
  /** In BMKG's own words, such as "Hujan Ringan". */
  label: string;
  /** BMKG's English for it. */
  labelEn: string;
  /** The kelurahan it is for. */
  place: string;
  icon: WeatherIcon;
  /** °C, whole. */
  temp: number;
  /** 0 (dry) to 1 (pouring). */
  rain: number;
  /** Share of the sky under cloud, 0 to 1. */
  cover: number;
  fog: boolean;
}

/** BMKG's code for the kelurahan whose centre is closest. */
export function kelurahanAt(at: { lat: number; lon: number }): string {
  const far = (k: (typeof KELURAHAN)[number]) => Math.hypot(k[2] - at.lat, k[3] - at.lon); // near the equator a degree is as long either way
  return KELURAHAN.reduce((a, b) => (far(b) < far(a) ? b : a))[0];
}

/** What the words mean for the picture and the rain; the number codes are not documented well enough. */
function sky(label: string): Pick<Weather, 'icon' | 'rain'> {
  const t = label.toLowerCase();
  if (/petir|badai/.test(t)) return { icon: 'storm', rain: 1 };
  if (/gerimis/.test(t)) return { icon: 'rain', rain: 0.25 };
  if (/hujan/.test(t)) return { icon: 'rain', rain: /lebat|deras/.test(t) ? 1 : /sedang/.test(t) ? 0.7 : 0.45 };
  if (/kabut|kabur|asap/.test(t)) return { icon: 'fog', rain: 0 };
  if (/cerah berawan/.test(t)) return { icon: 'part', rain: 0 };
  if (/cerah/.test(t)) return { icon: 'sun', rain: 0 };
  return { icon: 'cloud', rain: 0 };
}

interface Step {
  datetime: string;
  t: number;
  tcc: number;
  weather_desc: string;
  weather_desc_en?: string;
}

export function parseWeather(data: unknown, now: number): Weather {
  const d = data as { lokasi?: { desa?: string }; data?: Array<{ cuaca?: Step[][] }> } | null;
  const away = (s: Step) => Math.abs(Date.parse(s.datetime) - now);
  const steps = (d?.data?.[0]?.cuaca ?? []).flat()
    .filter((s) => typeof s?.weather_desc === 'string' && Number.isFinite(s.t) && away(s) <= TOO_FAR)
    .sort((a, b) => away(a) - away(b));
  if (!steps.length) throw new Error('Data cuacanya nggak valid');
  const [s] = steps;
  const k = sky(s.weather_desc);
  const cover = Number.isFinite(s.tcc) ? Math.min(1, Math.max(0, s.tcc / 100)) : k.icon === 'sun' ? 0.1 : 0.7;
  return { ...k, label: s.weather_desc, labelEn: s.weather_desc_en || s.weather_desc, place: d?.lokasi?.desa ?? '', temp: Math.round(s.t), cover: k.rain ? Math.max(cover, 0.85) : cover, fog: k.icon === 'fog' };
}

export async function fetchWeather(at: { lat: number; lon: number }): Promise<Weather> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT + kelurahanAt(at), { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseWeather(await res.json(), Date.now());
  } finally {
    clearTimeout(timer);
  }
}
