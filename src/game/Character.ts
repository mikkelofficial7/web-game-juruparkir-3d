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
  /** In a clothes shop (rupiah). */
  price: number;
  look: HumanLook;
}

const look = (over: Partial<HumanLook>): HumanLook => ({ ...ATTENDANT, ...over });

/** Under the vests: grey T-shirt, khaki cargo shorts and worn sneakers. */
const CASUAL = { top: 0x85878a, bottom: 0x8f7d5c, shorts: true, cargo: true, shoes: 0x857d71, sole: 0xb3a386, laces: true };

type Raw = Omit<Outfit, 'attribute' | 'price'>;

const RAW_VESTS: Raw[] = [
  { id: 'rompi-oranye', label: 'Rompi Oranye', tag: 'PARKIR', swatch: 0xf26a16,
    look: look({ vest: 0xf26a16, ...CASUAL, headColor: 0xf26a16 }) },
  { id: 'rompi-biru', label: 'Rompi Biru', tag: 'PARKIR', swatch: 0x1f6feb,
    look: look({ vest: 0x1f6feb, ...CASUAL, headColor: 0x1f6feb }) },
  { id: 'rompi-hijau-stabilo', label: 'Rompi Hijau Stabilo', tag: 'PARKIR', swatch: 0x86e02a,
    look: look({ vest: 0x86e02a, ...CASUAL, headColor: 0x86e02a, reflective: true }) },
];

/** Uniforms, with a detector and a baton; all with long trousers, like the costumes. */
const RAW_UNIFORMS: Raw[] = [
  { id: 'satpol-pp', label: 'Satpol BB', tag: 'POL BB', swatch: 0x827e60,
    look: look({ vest: undefined, top: 0x827e60, bottom: 0x171b22, sleeves: 'long', head: 'pet', headColor: 0x171b22 }) },
  // Was Dushub Biru Tua; the id stays so a saved choice still opens.
  { id: 'dishub-biru-tua', label: 'Satpum', tag: 'SATPUM', swatch: 0xf3e29a,
    look: look({ vest: undefined, top: 0xf3e29a, bottom: 0x17181c, shoes: 0x101113, head: 'pet', headColor: 0x17181c, uniform: 'satpum' }) },
  { id: 'dinas-perhubungan', label: 'Dinas Berhubungan', tag: 'DUSHUB', swatch: 0xe3e5f6,
    look: look({ vest: undefined, top: 0xe3e5f6, bottom: 0x18233f, shoes: 0x101113, sleeves: 'long', head: 'pet', headColor: 0x18233f, uniform: 'dushub' }) },
  // Was Dushub Formal; the id stays so a saved choice still opens.
  { id: 'dishub-formal', label: 'Tantara', tag: 'TANTARA', swatch: 0x3b4d3c,
    look: look({ vest: undefined, top: 0x3b4d3c, bottom: 0x3b4d3c, shoes: 0x141412, sleeves: 'long', head: 'pet', headColor: 0x2b3d2c, army: true }) },
];

/** Costumes, with a small flag. */
const RAW_COSTUMES: Raw[] = [
  { id: 'dishub-putih', label: 'Pemudi Oranye', tag: 'PEMUDI ORANYE', swatch: 0xf03a22,
    look: look({ vest: undefined, top: 0xf03a22, bottom: 0xf03a22, shoes: 0x141214, sleeves: 'long', headColor: 0xf03a22, camo: true }) },
  { id: 'fdr', label: 'FDR', tag: 'FDR', swatch: 0xd8231d,
    look: look({ vest: undefined, top: 0x17171a, bottom: 0x1b1d22, head: 'peci', headColor: 0xb3161c, print: 'fdr', flag: true }) },
  { id: 'grid-jaya', label: 'GRID JAYA', tag: 'GRID JAYA', swatch: 0xe9b83c,
    look: look({ vest: undefined, top: 0x17171a, bottom: 0x1b1d22, head: 'peci', headColor: 0xb3161c, print: 'grid' }) },
];

/** The same man, dressed in each of them. */
const dress = (raw: Raw[], attribute: OutfitAttribute, price: number): Outfit[] => raw.map((o) => ({ ...o, look: { ...o.look, model: `mc-${o.id}` }, attribute, price }));

/** To choose from on the start screen; in a clothes shop they are the ones on sale ("Diskon 50%"). */
export const VESTS: Outfit[] = dress(RAW_VESTS, 'lightstick', 100_000);
/** All there are, in the order of the clothes shops. */
export const OUTFITS: Outfit[] = [...dress(RAW_UNIFORMS, 'baton', 250_000), ...dress(RAW_COSTUMES, 'flag', 300_000), ...VESTS];
/** What a clothes shop has for somebody wearing `worn`: everything else. */
export const shopOutfits = (worn: string): Outfit[] => OUTFITS.filter((o) => o.id !== worn);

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
  return OUTFITS.find((o) => o.id === id) ?? VESTS[0];
}

/** The clothes somebody has, read back from a saved game: known ones, each once, and always what they wear. */
export function cleanClothes(saved: unknown, worn: string): string[] {
  const has = Array.isArray(saved) ? saved : [];
  return OUTFITS.map((o) => o.id).filter((id) => id === worn || has.includes(id));
}

export function cleanCharacter(c: Partial<CharacterData> | null | undefined): CharacterData {
  const name = (typeof c?.name === 'string' ? c.name : '').trim().slice(0, MAX_NAME_LENGTH);
  const minutes = SHIFT_MINUTES.includes(c?.minutes as number) ? (c!.minutes as number) : DEFAULT_CHARACTER.minutes;
  return { name, outfit: outfitById(c?.outfit ?? '').id, minutes };
}
