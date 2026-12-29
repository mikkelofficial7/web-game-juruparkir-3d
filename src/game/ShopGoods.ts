// What a minimarket or a warung sells to the attendant: snacks, drinks and cigarettes, at
// typical small-shop prices in Jakarta (rupiah). Names and colours follow the packs
// drawn on the shelves.

export type PackShape = 'pouch' | 'bar' | 'bottle' | 'carton' | 'cup' | 'box';

export interface ShopGood {
  name: string;
  price: number;
  /** A pack of cigarettes, to smoke. */
  smokes?: true;
  /** Its picture in the shop: the shape, the name on it, its colour and that of the lettering. */
  pack: readonly [shape: PackShape, label: string, back: string, ink: string];
}

export const SHOP_GOODS: ShopGood[] = [
  { name: 'Indomia goreng', price: 3500, pack: ['pouch', 'Indomia', '#e8262a', '#ffe000'] },
  { name: 'Mi Sedep soto', price: 3500, pack: ['pouch', 'Mi Sedep', '#f39a00', '#a30f14'] },
  { name: 'Teh Botul dingin', price: 5000, pack: ['bottle', 'Teh Botul', '#b3121d', '#ffffff'] },
  { name: 'Aque 600 ml', price: 4000, pack: ['bottle', 'Aque', '#bfe3f7', '#0b4fa0'] },
  { name: 'Pocori Swet', price: 8000, pack: ['bottle', 'Pocori', '#0067b9', '#ffffff'] },
  { name: 'Ultra Milik coklat', price: 7000, pack: ['carton', 'Ultra Milik', '#1560bd', '#ffffff'] },
  { name: 'Chitoto', price: 12000, pack: ['pouch', 'Chitoto', '#f6a800', '#7a1010'] },
  { name: 'Bengbang', price: 2500, pack: ['bar', 'Bengbang', '#5a2a16', '#ffd23c'] },
  { name: 'Tango-o wafer', price: 3000, pack: ['bar', 'Tango-o', '#7b2d8b', '#ffffff'] },
  { name: 'Silverquin', price: 15000, pack: ['bar', 'Silverquin', '#1b2a5c', '#d9dee6'] },
  { name: 'Kopi Kapal Epi seduh', price: 5000, pack: ['cup', 'Kapal Epi', '#a8201a', '#ffd23c'] },
  // One packet ("bungkus") each.
  { name: 'Rokok Suryo (1 bks)', price: 28000, smokes: true, pack: ['box', 'Suryo', '#8c1218', '#f4cf6a'] },
  { name: 'Malboro (1 bks)', price: 39000, smokes: true, pack: ['box', 'Malboro', '#d3121b', '#ffffff'] },
  { name: 'Gudang Garem (1 bks)', price: 43000, smokes: true, pack: ['box', 'Gudang Garem', '#b3242a', '#ffe08a'] },
  { name: 'Essi (1 bks)', price: 29000, smokes: true, pack: ['box', 'Essi', '#e9eef4', '#1b4f91'] },
];

/** Most of one thing in a single purchase. */
export const MOST = 9;

/** What is being bought: how many of each, in the order of SHOP_GOODS. */
export type Basket = number[];
export const basketTotal = (b: Basket): number => b.reduce((sum, n, i) => sum + n * SHOP_GOODS[i].price, 0);
export const basketCount = (b: Basket): number => b.reduce((sum, n) => sum + n, 0);
/** Packs of cigarettes among it. */
export const basketPacks = (b: Basket): number => b.reduce((sum, n, i) => sum + (SHOP_GOODS[i].smokes ? n : 0), 0);
