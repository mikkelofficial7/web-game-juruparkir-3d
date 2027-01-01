import { mixName, shavedName } from '../world/Cast';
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

/** The files of the tools (public/gear): the one for the right hand, then what hangs at the left thigh. */
const TOOLS: Record<OutfitAttribute, string[]> = { lightstick: ['lightstick'], baton: ['detector', 'baton'], flag: ['flag'] };

/** The same man, dressed in each of them, with the hat and tools that go with it. */
const dress = (raw: Raw[], attribute: OutfitAttribute, price: number): Outfit[] =>
  raw.map((o) => ({ ...o, look: { ...o.look, model: `mc-${o.id}`, hat: `hat-${o.id}`, tools: TOOLS[attribute] }, attribute, price }));

/** To choose from on the start screen; in a clothes shop they are the ones on sale ("Diskon 50%"). */
export const VESTS: Outfit[] = dress(RAW_VESTS, 'lightstick', 100_000);
/** All there are, in the order of the clothes shops. */
export const OUTFITS: Outfit[] = [...dress(RAW_UNIFORMS, 'baton', 250_000), ...dress(RAW_COSTUMES, 'flag', 300_000), ...VESTS];
/** The whole outfits a clothes shop has for somebody wearing `worn` ('' = pieces of several): everything else. */
export const shopOutfits = (worn: string): Outfit[] => OUTFITS.filter((o) => o.id !== worn);

/** What an outfit is made of; in a clothes shop each can be bought by itself ("Batangan"). The head and arms go with the shirt. */
export const PARTS = ['hat', 'top', 'bottom', 'shoes', 'tool'] as const;
export type Part = (typeof PARTS)[number];
export const PART_LABELS: Record<Part, string> = { hat: 'Topi', top: 'Baju', bottom: 'Celana', shoes: 'Sepatu', tool: 'Senjata' };

export interface Piece {
  /** The outfit it is taken from, or its own (see EXTRA); '' is no hat. */
  id: string;
  label: string;
  price: number;
}

/** Clothes of several outfits worn together: for each part the id of its piece. */
export type Mix = Record<Part, string>;

const piece = (id: string, label: string, price: number): Piece => ({ id, label, price });

/** Every piece once: what looks the same in several outfits is under the first of them (see SAME). A set in pieces never costs less than the set. */
export const PIECES: Record<Part, Piece[]> = {
  hat: [
    piece('', 'Tanpa topi', 0),
    piece('rompi-oranye', 'Topi oranye', 25_000), piece('rompi-biru', 'Topi biru', 25_000), piece('rompi-hijau-stabilo', 'Topi hijau stabilo', 25_000),
    piece('satpol-pp', 'Pet hitam', 50_000), piece('dinas-perhubungan', 'Pet biru tua', 50_000), piece('dishub-formal', 'Pet hijau', 50_000),
    piece('dishub-putih', 'Topi loreng oranye', 60_000), piece('fdr', 'Peci merah', 60_000),
  ],
  top: [...VESTS, ...OUTFITS.filter((o) => !VESTS.includes(o))].map((o) => piece(o.id, o.label, { lightstick: 50_000, baton: 110_000, flag: 140_000 }[o.attribute])),
  bottom: [
    piece('rompi-oranye', 'Celana pendek krem', 50_000), piece('shorts-jeans', 'Celana pendek jeans', 50_000),
    piece('shorts-ivory', 'Celana pendek putih gading', 50_000), piece('shorts-camo', 'Celana pendek loreng hijau', 50_000),
    piece('satpol-pp', 'Celana hitam', 60_000), piece('dinas-perhubungan', 'Celana biru tua', 60_000),
    piece('dishub-formal', 'Celana loreng hijau', 60_000), piece('dishub-putih', 'Celana loreng oranye', 70_000),
  ],
  // Of the boots only the black ones: the others have the colour of their own trousers round the ankle.
  shoes: [
    piece('rompi-oranye', 'Sepatu kets', 25_000), piece('satpol-pp', 'Sepatu hitam', 45_000), piece('fdr', 'Sepatu abu-abu', 50_000),
    piece('boot-black', 'Sepatu bot hitam', 50_000), piece('boot-khaki', 'Sepatu bot krem', 50_000),
    piece('convirse-black', 'Convirse hitam', 45_000), piece('convirse-red', 'Convirse merah', 45_000),
  ],
  tool: [
    piece('rompi-oranye', ATTRIBUTE_LABELS.lightstick, 20_000), piece('detector', 'Detektor', 35_000), piece('baton', 'Pentungan', 35_000),
    piece('fdr', ATTRIBUTE_LABELS.flag, 40_000),
  ],
};

/** Trousers and shoes of no outfit, each a model of its own (public/cast/mc-<id>.glb) with nothing else in it; the colours are for the drawn figure. */
const EXTRA: Record<string, Partial<HumanLook>> = {
  'shorts-jeans': { bottom: 0x4a6a92, shorts: true }, 'shorts-ivory': { bottom: 0xe9e1cc, shorts: true }, 'shorts-camo': { bottom: 0x4f6239, shorts: true },
  'boot-black': { shoes: 0x232121, sole: 0x1d1b1a }, 'boot-khaki': { shoes: 0xa5834f, sole: 0x4b3a29 },
  'convirse-black': { shoes: 0x262627, sole: 0xefece3, laces: true }, 'convirse-red': { shoes: 0xb3202a, sole: 0xf1eee6, laces: true },
};
const lookOf = (id: string): Partial<HumanLook> => (EXTRA[id] ? { ...EXTRA[id], model: `mc-${id}` } : outfitById(id).look);

/** Whether these trousers are short. */
export const isShorts = (id: string): boolean => !!lookOf(id).shorts;

/** What is carried for each of them (public/gear): in the right hand, a baton too. Only a whole uniform has a second thing, at the left thigh. */
const CARRIED: Record<string, string[]> = { 'rompi-oranye': TOOLS.lightstick, detector: ['detector'], baton: ['baton'], fdr: TOOLS.flag };

const [VEST, GUARD, CLUB, DETECTOR] = ['rompi-oranye', 'satpol-pp', 'fdr', 'detector'];
/** For the pieces of an outfit that are listed under another one. */
const SAME: Record<string, Partial<Mix>> = {
  'rompi-biru': { bottom: VEST, shoes: VEST, tool: VEST },
  'rompi-hijau-stabilo': { bottom: VEST, shoes: VEST, tool: VEST },
  'satpol-pp': { tool: DETECTOR },
  'dishub-biru-tua': { hat: GUARD, bottom: GUARD, shoes: GUARD, tool: DETECTOR },
  'dinas-perhubungan': { shoes: GUARD, tool: DETECTOR },
  'dishub-formal': { shoes: GUARD, tool: DETECTOR },
  'dishub-putih': { shoes: GUARD, tool: CLUB },
  fdr: { bottom: GUARD },
  'grid-jaya': { hat: CLUB, bottom: GUARD, shoes: CLUB, tool: CLUB },
};

const mixOf = (of: (p: Part) => string): Mix => Object.fromEntries(PARTS.map((p) => [p, of(p)])) as Mix;
const sameMix = (a: Mix, b: Mix): boolean => PARTS.every((p) => a[p] === b[p]);

/** The pieces of an outfit. */
export const setOf = (outfit: string, hat = true): Mix => mixOf((p) => (p === 'hat' && !hatOn(outfit, hat) ? '' : SAME[outfit]?.[p] ?? outfit));
/** All that is bought with an outfit, as `<part>:<id>`: a uniform has a baton besides what is in the hand. */
const piecesOf = (o: Outfit): string[] => [...PARTS.map((p) => `${p}:${setOf(o.id)[p]}`), ...(o.attribute === 'baton' ? ['tool:baton'] : [])];
/** The pieces somebody has on. */
export const wearing = (c: Dressed): Mix => c.mix ?? setOf(c.outfit, c.hat);
export const pieceById = (p: Part, id: string): Piece => PIECES[p].find((x) => x.id === id) ?? PIECES[p][0];

/** What a barber does (world/Hair), with what it costs (rupiah). */
export interface Haircut {
  id: string;
  label: string;
  price: number;
}
const cut = (id: string, label: string, price = 35_000): Haircut => ({ id, label, price });
export const HAIRCUTS: Haircut[] = [
  cut('buzz-cut', 'Buzz Cut'), cut('low-taper-fade', 'Low Taper Fade'), cut('two-block', 'Two Block'), cut('comma-hair', 'Comma Hair'), cut('mohawk', 'Mohawk'),
  cut('modern-mullet', 'Modern Mullet', 40_000), cut('pompadour', 'Pompadour', 40_000), cut('dreadlocks', 'Dreadlocks', 40_000), cut('man-bun', 'Man Bun', 40_000),
  cut('afro-cut', 'Afro Cut', 40_000), cut('bald', 'Bald'),
];
/** Never been to a barber in this game: the hair they came with. */
export const NO_STYLE = 'none';
/** The colours a barber has, each for any cut and in its price; `tone` is that of a strand in daylight. */
export interface HairColour {
  id: string;
  label: string;
  tone: number;
}
const dye = (id: string, label: string, tone: number): HairColour => ({ id, label, tone });
export const HAIR_COLOURS: HairColour[] = [
  dye('black', 'Hitam Alami', 0x1a1512), dye('dark-brown', 'Cokelat Tua', 0x3d281b), dye('brown', 'Cokelat Sedang', 0x61402a), dye('light-brown', 'Cokelat Muda', 0x86623f), dye('ash-brown', 'Cokelat Abu', 0x6f6355),
  dye('blonde', 'Pirang', 0xa9885e), dye('platinum', 'Pirang Platinum', 0xc4b79c), dye('grey', 'Abu-abu', 0x6c6d70), dye('silver', 'Perak', 0x9da2a8),
];
const NATURAL = HAIR_COLOURS[0].id;
export const hairColourById = (id: unknown): HairColour => HAIR_COLOURS.find((x) => x.id === id) ?? HAIR_COLOURS[0];
/** There is nothing to dye on a bald head. */
export const dyeable = (cut: string): boolean => cut !== 'bald';
/** The cuts a barber offers in a colour: all but the one they have, and that one too in another colour. */
export const shopHaircuts = (c: Dressed, colour = hairColourById(c.hairColor).id): Haircut[] => HAIRCUTS.filter((x) => x.id !== c.hairStyle || (dyeable(x.id) && colour !== hairColourById(c.hairColor).id));
/** The picture of a cut in a colour, in public/avatars without the extension (`npm run avatars hair`). */
export const hairPicture = (cut: string, colour: string): string => `hair-${cut}${colour === NATURAL || !dyeable(cut) ? '' : `--${colour}`}`;
const cleanStyle = (id: unknown): string => HAIRCUTS.find((x) => x.id === id)?.id ?? NO_STYLE;

export interface Dressed {
  outfit: string;
  hat?: boolean;
  mix?: Mix | null;
  hairStyle?: string;
  hairColor?: string;
}

export interface CharacterData extends Dressed {
  name: string;
  outfit: string;
  /** Wearing the hat that goes with it; only a vest can be worn without. */
  hat: boolean;
  /** Pieces of several outfits instead of a whole one, which `outfit` then only gives the shirt of; else null. */
  mix: Mix | null;
  /** The id of their haircut, or `NO_STYLE`. In the saved game like all of this. */
  hairStyle: string;
  /** The id of its colour (`HAIR_COLOURS`); natural black unless a barber dyed it. */
  hairColor: string;
  /** Shift length in minutes; 0 = no timer. */
  minutes: number;
}

/** Shift lengths offered on the start screen (0 = no timer). */
export const SHIFT_MINUTES = [5, 10, 15, 30, 0];

export const DEFAULT_CHARACTER: CharacterData = { name: '', outfit: 'rompi-oranye', hat: true, mix: null, hairStyle: NO_STYLE, hairColor: NATURAL, minutes: 5 };

export function outfitById(id: string): Outfit {
  return OUTFITS.find((o) => o.id === id) ?? VESTS[0];
}

/** Everything but a vest is always worn with its hat. */
const hatOn = (outfit: string, hat: unknown): boolean => hat !== false || !VESTS.some((o) => o.id === outfit);

/** What somebody looks like: what they have on, and their haircut. */
export function worn(c: Dressed): Outfit {
  const o = clothed(c), style = cleanStyle(c.hairStyle);
  return style === NO_STYLE ? o : { ...o, look: { ...o.look, haircut: style, hair: hairColourById(c.hairColor).tone, model: shavedName(o.look.model!, style) } };
}

/** What somebody has on: their outfit, with or without its hat, or the pieces they put together. */
function clothed(c: Dressed): Outfit {
  if (c.mix) {
    const hat = outfitById(c.mix.hat), top = outfitById(c.mix.top), b = lookOf(c.mix.bottom), s = lookOf(c.mix.shoes);
    const look: HumanLook = {
      ...top.look, bottom: b.bottom!, shorts: b.shorts, cargo: b.cargo, shoes: s.shoes!, sole: s.sole, laces: s.laces,
      head: c.mix.hat ? hat.look.head : 'hair', headColor: hat.look.headColor, hat: c.mix.hat ? hat.look.hat : undefined,
      model: mixName(top.look.model!, b.model!, s.model!), tools: CARRIED[c.mix.tool],
    };
    return { ...top, look };
  }
  const o = outfitById(c.outfit);
  return hatOn(o.id, c.hat) ? o : { ...o, look: { ...o.look, hat: undefined, head: 'hair' } };
}

/** Its picture in public/avatars, without the extension: drawn by `npm run avatars`, a vest with and without the hat. */
export const pictureOf = (outfit: string, hat = true): string => (hatOn(outfit, hat) ? outfit : `${outfit}--none`);

/** The shoes a shoe shop has for somebody: all but the pair they have on. */
export const shopShoes = (c: Dressed): Piece[] => PIECES.shoes.filter((x) => x.id !== wearing(c).shoes);

/** Whether a piece is among these clothes, by itself or in an outfit. No hat is always there. */
export const hasPiece = (clothes: readonly string[], p: Part, id: string): boolean =>
  !id || clothes.includes(`${p}:${id}`) || OUTFITS.some((o) => clothes.includes(o.id) && piecesOf(o).includes(`${p}:${id}`));

/** On top of what is left to pay for an outfit of which they bought some pieces before (rupiah). */
const COMPLETING = 15_000;
/** What a whole outfit costs somebody with these clothes: nothing when it is theirs; less the pieces of it they bought one by one, plus
 * `COMPLETING`. Pieces that came with another whole outfit take nothing off, nor do those of another vest complete but for its hat (a game can begin in one). */
export function outfitPrice(clothes: readonly string[], o: Outfit): number {
  if (clothes.includes(o.id)) return 0;
  const bare = VESTS.filter((v) => v !== o).map((v) => PARTS.filter((p) => p !== 'hat').map((p) => `${p}:${setOf(v.id)[p]}`)).filter((v) => v.every((x) => clothes.includes(x))).flat();
  const bought = piecesOf(o).filter((x) => clothes.includes(x) && !bare.includes(x));
  if (!bought.length) return o.price;
  const paid = bought.reduce((sum, x) => { const [p, id] = x.split(':'); return sum + pieceById(p as Part, id).price; }, 0);
  return Math.max(0, o.price - paid) + COMPLETING;
}

/** The clothes somebody has, read back from a saved game: known ones, each once, and always what they wear. Outfits by id, then single
 * pieces as `<part>:<id>`; one of which they have every piece is a whole one. */
export function cleanClothes(saved: unknown, me: Dressed): string[] {
  const on = wearing(me); // a vest worn without its hat does not bring the hat along
  const has: unknown[] = [...(Array.isArray(saved) ? saved : []), ...(me.mix || me.hat === false ? PARTS.map((p) => `${p}:${on[p]}`) : [me.outfit])];
  const bought = has.filter((x): x is string => typeof x === 'string');
  if (bought.includes('tool:satpol-pp')) bought.push('tool:detector', 'tool:baton'); // sold together at first
  const outfits = OUTFITS.filter((o) => bought.includes(o.id) || piecesOf(o).every((x) => { const [p, id] = x.split(':'); return hasPiece(bought, p as Part, id); })).map((o) => o.id);
  const loose = PARTS.flatMap((p) => PIECES[p].filter((x) => bought.includes(`${p}:${x.id}`) && !hasPiece(outfits, p, x.id)).map((x) => `${p}:${x.id}`));
  return [...outfits, ...loose];
}

/** Those clothes as they are in the saved game: whole outfits, and pieces bought one by one. */
export interface SavedClothes {
  fullAttire?: string[];
  separateOutfit?: string[];
}
export const packClothes = (clothes: readonly string[]): Required<SavedClothes> => ({ fullAttire: clothes.filter((x) => !x.includes(':')), separateOutfit: clothes.filter((x) => x.includes(':')) });
/** Read back; a game saved before had all of them in one list, `clothes`. */
export function unpackClothes(s: SavedClothes & { clothes?: unknown }, me: Dressed): string[] {
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  return cleanClothes([...list(s.fullAttire), ...list(s.separateOutfit), ...list(s.clothes)], me);
}

/** Pieces read back; null when one is unknown. */
function cleanMix(m: unknown): Mix | null {
  if (!m || typeof m !== 'object') return null;
  const mix = mixOf((p) => (m as Mix)[p]);
  if (mix.tool === 'satpol-pp') mix.tool = DETECTOR; // was detector and baton in one
  return PARTS.every((p) => PIECES[p].some((x) => x.id === mix[p])) ? mix : null;
}

/** What to wear for these pieces: the outfit itself when they are all of one (never a uniform, whose baton at the thigh is no piece of a mix). */
export function dressed(m: Mix): Required<Omit<Dressed, 'hairStyle' | 'hairColor'>> {
  const outfit = m.top;
  if (outfitById(outfit).attribute !== 'baton') for (const hat of [true, false]) if (sameMix(m, setOf(outfit, hat))) return { outfit, hat, mix: null };
  return { outfit, hat: true, mix: m };
}

export function cleanCharacter(c: Partial<CharacterData> | null | undefined): CharacterData {
  const name = (typeof c?.name === 'string' ? c.name : '').trim().slice(0, MAX_NAME_LENGTH);
  const minutes = SHIFT_MINUTES.includes(c?.minutes as number) ? (c!.minutes as number) : DEFAULT_CHARACTER.minutes;
  const outfit = outfitById(c?.outfit ?? '').id, mix = cleanMix(c?.mix);
  return { name, ...(mix ? dressed(mix) : { outfit, hat: hatOn(outfit, c?.hat), mix: null }), hairStyle: cleanStyle(c?.hairStyle), hairColor: hairColourById(c?.hairColor).id, minutes };
}
