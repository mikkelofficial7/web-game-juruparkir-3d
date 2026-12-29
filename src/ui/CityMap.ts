// The board in "Pilih wilayah Jakarta": five raised cities on a tilted map table, after
// the owner's reference picture. The board itself is a picture (scripts/draw-citymap.ts);
// the cities over it are outlines that light up and can be clicked, each with its sign.

import { BORDERS_OF, CITIES, type CityId } from '../geo/Cities';
import type { GeoLocation } from '../geo/types';
import { label, t } from '../i18n';

/** Size of the picture, and the ground its frame encloses. */
export const BOARD = { w: 2000, h: 1310, north: -6.062, south: -6.386, west: 106.664, east: 106.994 } as const;
/** Where the corners of that ground come in the picture: far edge, near edge. */
const FAR = { x0: 278, x1: 1738, y: 72 }, NEAR = { x0: 90, x1: 1926, y: 1192 };

/** Colours of the cities, as in the reference picture. */
export const TINT: Record<CityId, string> = { jakut: '#3f9fc4', jakbar: '#e0762f', jakpus: '#efab35', jaksel: '#4fa757', jaktim: '#8257bd' };
/** Middle of each sign. */
const SIGN: Record<CityId, [lat: number, lon: number]> = {
  jakut: [-6.124, 106.9], jakbar: [-6.153, 106.735], jakpus: [-6.183, 106.836], jaksel: [-6.274, 106.803], jaktim: [-6.236, 106.921],
};

/** A place on the board, seen from the south and above. */
export function onBoard(lat: number, lon: number): [x: number, y: number] {
  const u = (lon - BOARD.west) / (BOARD.east - BOARD.west), v = (BOARD.north - lat) / (BOARD.north - BOARD.south);
  // Perspective: straight edges stay straight, what is farther is smaller.
  const k = (FAR.x1 - FAR.x0) / (NEAR.x1 - NEAR.x0), s = (v * k) / (1 - v * (1 - k));
  const x0 = FAR.x0 + (NEAR.x0 - FAR.x0) * s, x1 = FAR.x1 + (NEAR.x1 - FAR.x1) * s;
  return [x0 + (x1 - x0) * u, FAR.y + (NEAR.y - FAR.y) * s];
}

const SVG = 'http://www.w3.org/2000/svg';

/** Fill `into` with the board; the notes under the names are filled in by the caller (`data-city`). */
export function cityMap(into: HTMLElement, places: readonly GeoLocation[], fresh: boolean, pick: (l: GeoLocation) => void): void {
  const board = document.createElement('div');
  board.className = 'citymap';
  const img = document.createElement('img');
  img.src = 'citymap.webp';
  img.alt = '';
  img.width = BOARD.w;
  img.height = BOARD.h;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${BOARD.w} ${BOARD.h}`);
  svg.setAttribute('aria-hidden', 'true');
  board.append(img, svg);
  for (const l of places) {
    const area = document.createElementNS(SVG, 'path');
    area.setAttribute('d', BORDERS_OF[l.city].map((r) => `M${r.map((p) => onBoard(p.lat, p.lon).map((n) => n.toFixed(1)).join(' ')).join('L')}Z`).join(''));
    svg.append(area);

    const [x, y] = onBoard(...SIGN[l.city]);
    const sign = document.createElement('button');
    sign.type = 'button';
    sign.className = 'city-sign';
    sign.style.cssText = `left:${((x / BOARD.w) * 100).toFixed(2)}%;top:${((y / BOARD.h) * 100).toFixed(2)}%;--tint:${TINT[l.city]}`;
    const name = document.createElement('strong');
    label(name, () => t(CITIES[l.city].name));
    const note = document.createElement('small');
    note.dataset.city = l.city;
    sign.append(name, note);
    if (l.fresh && fresh) {
      const badge = document.createElement('b');
      badge.className = 'loc-new';
      label(badge, () => t('Baru'));
      sign.append(badge);
    }
    board.append(sign);

    const lit = (on: boolean) => () => { area.classList.toggle('lit', on); sign.classList.toggle('lit', on); };
    for (const el of [area, sign]) {
      el.addEventListener('pointerenter', lit(true));
      el.addEventListener('pointerleave', lit(false));
      el.addEventListener('click', () => pick(l));
    }
    sign.addEventListener('focus', lit(true));
    sign.addEventListener('blur', lit(false));
  }
  into.replaceChildren(board);
}
