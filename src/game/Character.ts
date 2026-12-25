import { ATTENDANT, type HumanLook } from '../world/Human';

export const MAX_NAME_LENGTH = 100;
/** A shift cannot start until the attendant has a name at least this long. */
export const MIN_NAME_LENGTH = 3;

export const OUTFIT_GROUPS = [
  'Parkiran Non Resmi (Umum / Liar)',
  'Parkiran Resmi Pemerintah (Non Perusahaan)',
] as const;

export type OutfitAttribute = 'lightstick' | 'baton';

export const ATTRIBUTE_LABELS: Record<OutfitAttribute, string> = {
  lightstick: 'Lightstick',
  baton: 'Baton',
};

export interface Outfit {
  id: string;
  label: string;
  group: 0 | 1;
  tag: string;
  swatch: number;
  attribute: OutfitAttribute;
  look: HumanLook;
}

const look = (over: Partial<HumanLook>): HumanLook => ({ ...ATTENDANT, ...over });

const RAW_OUTFITS: Omit<Outfit, 'attribute'>[] = [
  { id: 'rompi-oranye', label: 'Rompi Oranye', group: 0, tag: 'PARKIR', swatch: 0xf26a16,
    look: look({ vest: 0xf26a16, top: 0xf2efe6, headColor: 0xf26a16 }) },
  { id: 'rompi-hijau-stabilo', label: 'Rompi Hijau Stabilo', group: 0, tag: 'PARKIR', swatch: 0x86e02a,
    look: look({ vest: 0x86e02a, top: 0xf2efe6, headColor: 0x86e02a, reflective: true }) },
  { id: 'rompi-merah', label: 'Rompi Merah', group: 0, tag: 'PARKIR', swatch: 0xd7263d,
    look: look({ vest: 0xd7263d, top: 0xf2efe6, headColor: 0xd7263d }) },
  { id: 'rompi-biru', label: 'Rompi Biru', group: 0, tag: 'PARKIR', swatch: 0x1f6feb,
    look: look({ vest: 0x1f6feb, top: 0xf2efe6, headColor: 0x1f6feb }) },
  { id: 'kaos-polo', label: 'Kaos Polo', group: 0, tag: 'PARKIR', swatch: 0x2b3646,
    look: look({ vest: undefined, top: 0x2b3646, headColor: 0x2b3646 }) },
  { id: 'kaos-hijau', label: 'Kaos Hijau', group: 0, tag: 'PARKIR', swatch: 0x1e8b4c,
    look: look({ vest: undefined, top: 0x1e8b4c, headColor: 0x1e8b4c }) },

  { id: 'dishub-formal', label: 'Dushub Formal', group: 1, tag: 'DUSHUB', swatch: 0xeaf1f7,
    look: look({ vest: undefined, top: 0xeaf1f7, bottom: 0x1c2736, sleeves: 'long', headColor: 0x17427a }) },
  { id: 'dishub-reflektif', label: 'Dushub Reflektif', group: 1, tag: 'DUSHUB', swatch: 0xd9e21f,
    look: look({ vest: 0xd9e21f, top: 0x1d2b3c, bottom: 0x1c222a, sleeves: 'long', headColor: 0xd9e21f, reflective: true }) },
  { id: 'dishub-biru-tua', label: 'Dushub Biru Tua', group: 1, tag: 'DUSHUB', swatch: 0x154078,
    look: look({ vest: undefined, top: 0x154078, bottom: 0x18202b, sleeves: 'long', headColor: 0x0e2d56 }) },
  { id: 'dishub-putih', label: 'Pemudi Orange', group: 1, tag: 'PEMUDI ORANGE', swatch: 0xf03a22,
    look: look({ vest: undefined, top: 0xf03a22, bottom: 0xf03a22, shoes: 0x141214, sleeves: 'long', headColor: 0xf03a22, camo: true }) },
  { id: 'satpol-pp', label: 'Satpol BB', group: 1, tag: 'POL BB', swatch: 0x2c3b55,
    look: look({ vest: undefined, top: 0x2c3b55, bottom: 0x171b22, sleeves: 'long', headColor: 0x171b22 }) },
  { id: 'dinas-perhubungan', label: 'Dinas Berhubungan', group: 1, tag: 'DUSHUB', swatch: 0x1f5da8,
    look: look({ vest: 0x1f5da8, top: 0xd5e3f0, bottom: 0x1e2a3a, sleeves: 'long', headColor: 0x1a5ca8 }) },
];

export const OUTFITS: Outfit[] = RAW_OUTFITS.map((o) => ({
  ...o,
  attribute: o.group === 0 ? 'lightstick' : 'baton',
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
