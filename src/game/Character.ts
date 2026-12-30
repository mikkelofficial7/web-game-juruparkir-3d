import { ATTENDANT, type HumanLook } from '../world/Human';

export const MAX_NAME_LENGTH = 100;
/** A shift cannot start until the attendant has a name at least this long. */
export const MIN_NAME_LENGTH = 3;

export type OutfitAttribute = 'lightstick' | 'baton' | 'flag';

export const ATTRIBUTE_LABELS: Record<OutfitAttribute, string> = {
  lightstick: 'Lightstick',
  baton: 'Detektor + pentungan',
  flag: 'Bendera',
};

export interface Outfit {
  id: string;
  label: string;
  tag: string;
  swatch: number;
  attribute: OutfitAttribute;
  look: HumanLook;
}

const look = (over: Partial<HumanLook>): HumanLook => ({ ...ATTENDANT, ...over });

/** Under the vests: grey T-shirt, khaki cargo shorts and worn sneakers. */
const CASUAL = { top: 0x85878a, bottom: 0x8f7d5c, shorts: true, cargo: true, shoes: 0x857d71, sole: 0xb3a386, laces: true };

const RAW_OUTFITS: Omit<Outfit, 'attribute'>[] = [
  { id: 'rompi-oranye', label: 'Rompi Oranye', tag: 'PARKIR', swatch: 0xf26a16,
    look: look({ vest: 0xf26a16, ...CASUAL, headColor: 0xf26a16 }) },
  { id: 'rompi-biru', label: 'Rompi Biru', tag: 'PARKIR', swatch: 0x1f6feb,
    look: look({ vest: 0x1f6feb, ...CASUAL, headColor: 0x1f6feb }) },
  { id: 'rompi-hijau-stabilo', label: 'Rompi Hijau Stabilo', tag: 'PARKIR', swatch: 0x86e02a,
    look: look({ vest: 0x86e02a, ...CASUAL, headColor: 0x86e02a, reflective: true }) },
];

export const OUTFITS: Outfit[] = RAW_OUTFITS.map((o) => ({
  ...o,
  look: { ...o.look, model: `mc-${o.id}` }, // the same man, dressed in this outfit
  attribute: 'lightstick',
}));

export interface CharacterData {
  name: string;
  outfit: string;
  /** Shift length in minutes; 0 = no timer. */
  minutes: number;
}

/** Shift lengths offered on the start screen (0 = no timer). */
export const SHIFT_MINUTES = [5, 10, 15, 30, 0];

export const DEFAULT_CHARACTER: CharacterData = { name: '', outfit: 'rompi-oranye', minutes: 5 };

export function outfitById(id: string): Outfit {
  return OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];
}

export function cleanCharacter(c: Partial<CharacterData> | null | undefined): CharacterData {
  const name = (typeof c?.name === 'string' ? c.name : '').trim().slice(0, MAX_NAME_LENGTH);
  const minutes = SHIFT_MINUTES.includes(c?.minutes as number) ? (c!.minutes as number) : DEFAULT_CHARACTER.minutes;
  return { name, outfit: outfitById(c?.outfit ?? '').id, minutes };
}
