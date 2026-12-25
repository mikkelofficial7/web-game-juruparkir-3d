// What a warung counter sells to the attendant: snacks and drinks only, at
// typical small-shop prices in Jakarta (rupiah). Names follow the packs drawn
// on the shelves.

export interface ShopGood {
  name: string;
  price: number;
}

export const SHOP_GOODS: ShopGood[] = [
  { name: 'Indomia goreng', price: 3500 },
  { name: 'Mi Sedep soto', price: 3500 },
  { name: 'Teh Botul dingin', price: 5000 },
  { name: 'Aque 600 ml', price: 4000 },
  { name: 'Pocori Swet', price: 8000 },
  { name: 'Ultra Milik coklat', price: 7000 },
  { name: 'Chitoto', price: 12000 },
  { name: 'Bengbang', price: 2500 },
  { name: 'Tango-o wafer', price: 3000 },
  { name: 'Silverquin', price: 15000 },
  { name: 'Kopi Kapal Epi seduh', price: 5000 },
];

/** The good a counter offers now: changes after each sale. */
export function shopGood(seed: number, sold: number): ShopGood {
  return SHOP_GOODS[(seed + sold * 7) % SHOP_GOODS.length];
}
