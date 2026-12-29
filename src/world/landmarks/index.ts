// Which model stands for which real place.

import { finish, type Steps } from '../../app/steps';
import { measured, type LandmarkId, type PlacedLandmark } from '../../geo/Landmarks';
import { Kit } from '../Kit';
import type { Batches, Place } from '../Walls';
import { Land, type Surface } from './Land';
import * as civic from './Civic';
import * as decks from './Decks';
import * as faith from './Faith';
import * as greens from './Greens';
import * as halls from './Halls';
import * as heritage from './Heritage';
import * as markets from './Markets';
import * as modern from './Modern';
import * as monuments from './Monuments';
import * as museums from './Museums';
import * as oldTown from './OldTown';
import * as parks from './Parks';
import * as shore from './Shore';
import * as state from './State';
import * as tmii from './Tmii';

type Model = (l: Land) => Steps | void;

const { schooner: _, ...kotaTua } = oldTown;
const { horns: __, ...taman } = tmii;
export const MODELS: Record<LandmarkId, Model> = { ...parks, ...taman, ...shore, ...monuments, ...faith, ...civic, ...modern, ...kotaTua, ...state, ...heritage, ...museums, ...markets, ...halls, ...greens, ...decks };

/** Build one real place where it stands. Large ones pause between their parts. */
export function* buildLandmark(p: PlacedLandmark, out: Batches, place: Place, surface?: Surface): Steps {
  // Swept paving, clean pools and roofs: see KEPT in SurfaceSkin.
  const kept: Batches = (key, fine) => {
    const b = out(key, fine);
    b.tag = key === 'plaster' ? 1 : 0;
    return b;
  };
  const l = new Land(new Kit(p.x, p.z, p.yaw), kept, place, measured(p.id), 7, surface);
  const steps = MODELS[p.id]?.(l);
  if (steps) yield* steps;
}
export const buildLandmarkNow = (p: PlacedLandmark, out: Batches, place: Place, surface?: Surface): void => finish(buildLandmark(p, out, place, surface));
