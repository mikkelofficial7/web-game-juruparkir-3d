// Street vendors who push their carts through the neighbourhood and call out
// what they sell. Plain data: the cart is drawn in world/VendorCart.ts and the
// calls are voiced in audio/AudioManager.ts.

/** Signature noise a vendor makes besides the call. */
export type VendorSound =
  | 'bowl' // spoon on a porcelain bowl: "ting ting ting"
  | 'kentongan' // hollow bamboo block: "tok tok tok"
  | 'wok' // spatula on the wok: "tek tek"
  | 'jingle' // little tune from a speaker
  | 'bell' // bicycle bell
  | 'clank' // metal tapped on a gas cylinder
  | 'horn' // rubber bulb horn
  | 'toy' // squeaky toy trumpet
  | 'sizzle' // oil in the pan
  | 'tap' // small cobbler's hammer
  | 'megaphone' // recorded call through a loudspeaker
  | 'none';

/** How the cart is built. */
export type CartKind =
  | 'case' // cabinet with a glass case on top, usually a roof
  | 'stove' // cabinet with a burner, wok or pan, and a glass case
  | 'tray' // open tray with low sides and a load piled up
  | 'rack' // frame for cylinders or gallons
  | 'freezer' // insulated box with a parasol
  | 'jars' // big glass jars on a counter
  | 'toys' // pole frame hung with toys and balloons
  | 'junk' // big wooden cart piled with scrap
  | 'cobbler'; // small wooden box on wheels

export type CartLoad =
  | 'bowls' | 'balls' | 'pot' | 'fried' | 'satay' | 'rice' | 'bread' | 'tofu' | 'ice' | 'fruit' | 'greens'
  | 'gas' | 'galon' | 'noodles' | 'pancake' | 'bottles' | 'cendol' | 'coconut' | 'eggroll' | 'pempek'
  | 'toys' | 'scrap' | 'fish' | 'corn' | 'crackers' | 'shoes' | 'batagor' | 'ketoprak' | 'cilok';

export interface VendorType {
  id: string;
  label: string;
  /** Lettering on the cart; empty for a cart without a sign. */
  sign: string;
  signColor: string;
  signInk: string;
  shouts: string[];
  /** What the attendant can buy here (hard-coded street price, rupiah); none for the scrap buyer and the cobbler. */
  menu?: { name: string; price: number };
  sound: VendorSound;
  cart: CartKind;
  load: CartLoad;
  body: number; // main paint colour
  trim: number;
  roof?: number;
  female?: boolean;
}

export const VENDOR_TYPES: VendorType[] = [
  { id: 'bakso', menu: { name: 'Bakso Malang', price: 15000 }, label: 'Tukang Bakso', sign: 'BAKSO MALANG', signColor: '#c4161c', signInk: '#ffffff', shouts: ['Baksooo… bakso!', 'Bakso, bakso urat!', 'Bakso… masih anget!'], sound: 'bowl', cart: 'case', load: 'bowls', body: 0x1f6fb2, trim: 0xf2f2ee, roof: 0xd9342b },
  { id: 'sayur', menu: { name: 'Seikat Bayam', price: 5000 }, label: 'Tukang Sayur', sign: 'SAYUR SEGAR', signColor: '#2e8b3a', signInk: '#ffffff', shouts: ['Yuuur… sayuuur!', 'Sayur, Bu… seger-seger!', 'Sayur mayur… murah!'], sound: 'none', cart: 'tray', load: 'greens', body: 0x3b6e8f, trim: 0x9a9a92, roof: 0x2f7fc1 },
  { id: 'siomay', menu: { name: 'Siomay', price: 15000 }, label: 'Tukang Siomay', sign: 'SIOMAY BANDUNG', signColor: '#f4c430', signInk: '#7a1712', shouts: ['Siomaaay… siomay!', 'Siomay, bumbu kacang!', 'Siomay… anget!'], sound: 'kentongan', cart: 'case', load: 'pot', body: 0xe8e2cf, trim: 0x8a2f1f, roof: 0x2a7f4f },
  { id: 'mieayam', menu: { name: 'Mie Ayam', price: 15000 }, label: 'Tukang Mie Ayam', sign: 'MIE AYAM', signColor: '#f28c1b', signInk: '#ffffff', shouts: ['Mie ayaaam… mie ayam!', 'Mie ayam, pangsit… anget!'], sound: 'kentongan', cart: 'case', load: 'noodles', body: 0xd9a53a, trim: 0x5b2a17, roof: 0x1f5fa8 },
  { id: 'gorengan', menu: { name: 'Gorengan 5 biji', price: 10000 }, label: 'Tukang Gorengan', sign: 'GORENGAN', signColor: '#7a3b10', signInk: '#ffd34d', shouts: ['Gorengan… anget, anget!', 'Bakwan, tempe, pisang goreng!', 'Gorengan… baru diangkat!'], sound: 'sizzle', cart: 'stove', load: 'fried', body: 0x8a5a2b, trim: 0xe9e3d3, roof: 0x2d6a8a },
  { id: 'sate', menu: { name: 'Sate Ayam 10 tusuk', price: 25000 }, label: 'Tukang Sate', sign: 'SATE MADURA', signColor: '#1b1b1b', signInk: '#ffd34d', shouts: ['Teee… sateee!', 'Sate ayam, sate kambing!', 'Satee… sate!'], sound: 'none', cart: 'stove', load: 'satay', body: 0x6b3a1f, trim: 0xd9c9a3 },
  { id: 'nasgor', menu: { name: 'Nasi Goreng', price: 18000 }, label: 'Tukang Nasi Goreng', sign: 'NASI GORENG', signColor: '#b8191f', signInk: '#ffe14d', shouts: ['Nasi goreeeng!', 'Nasi goreng, mie goreng… tek tek!'], sound: 'wok', cart: 'stove', load: 'rice', body: 0x2c5e9e, trim: 0xf0ece2, roof: 0xb8191f },
  { id: 'bubur', menu: { name: 'Bubur Ayam', price: 15000 }, label: 'Tukang Bubur Ayam', sign: 'BUBUR AYAM', signColor: '#ffffff', signInk: '#1f5fa8', shouts: ['Buburrr… bubur ayam!', 'Bubur ayam… masih panas!'], sound: 'bowl', cart: 'case', load: 'pot', body: 0xf2efe6, trim: 0x1f5fa8, roof: 0x3a8fd9 },
  { id: 'roti', menu: { name: 'Roti Manis', price: 8000 }, label: 'Tukang Roti Keliling', sign: 'ROTI', signColor: '#7b2d8b', signInk: '#ffffff', shouts: ['Rotiii… roti!', 'Roti manis… roti!'], sound: 'jingle', cart: 'case', load: 'bread', body: 0x7b2d8b, trim: 0xf6f0e4 },
  { id: 'tahubulat', menu: { name: 'Tahu Bulat 10 biji', price: 5000 }, label: 'Tukang Tahu Bulat', sign: 'TAHU BULAT', signColor: '#f6d11b', signInk: '#c0161c', shouts: ['Tahu bulat! Digoreng dadakan!', 'Lima ratusan… gurih-gurih!', 'Tahu bulat… anget!'], sound: 'megaphone', cart: 'stove', load: 'tofu', body: 0xf6d11b, trim: 0xc0161c, roof: 0xc0161c },
  { id: 'cilok', menu: { name: 'Cilok', price: 5000 }, label: 'Tukang Cilok', sign: 'CILOK', signColor: '#e2367a', signInk: '#ffffff', shouts: ['Cilok… cilok!', 'Ciloook… pedes, manis!'], sound: 'none', cart: 'case', load: 'cilok', body: 0xe2367a, trim: 0xf2f2ee, roof: 0x2e9b5f },
  { id: 'eskrim', menu: { name: 'Es Krim', price: 5000 }, label: 'Tukang Es Krim', sign: 'ES KRIM', signColor: '#1fa3d9', signInk: '#ffffff', shouts: ['Es krim… es krim!', 'Es krim… dingin, seger!'], sound: 'jingle', cart: 'freezer', load: 'ice', body: 0xf4f6f8, trim: 0x1fa3d9, roof: 0xe8452c },
  { id: 'buah', menu: { name: 'Potongan Buah', price: 7000 }, label: 'Tukang Buah', sign: 'BUAH SEGAR', signColor: '#2b9a3e', signInk: '#ffffff', shouts: ['Buah… buah seger!', 'Semangka, melon, nanas… dingin!'], sound: 'none', cart: 'case', load: 'fruit', body: 0x2b9a3e, trim: 0xf2f2ee, roof: 0xf28c1b },
  { id: 'batagor', menu: { name: 'Batagor', price: 15000 }, label: 'Tukang Batagor', sign: 'BATAGOR', signColor: '#1f3e8a', signInk: '#ffd34d', shouts: ['Batagor… batagooor!', 'Batagor, bumbu kacang… pedes!'], sound: 'kentongan', cart: 'case', load: 'batagor', body: 0xd9d2bd, trim: 0x1f3e8a, roof: 0x1f3e8a },
  { id: 'gas', menu: { name: 'Gas LPG 3 kg', price: 22000 }, label: 'Tukang Gas LPG', sign: 'GAS LPG', signColor: '#2f9e44', signInk: '#ffffff', shouts: ['Gaaas… gas!', 'Gas melon… tiga kilo!'], sound: 'clank', cart: 'rack', load: 'gas', body: 0x4a4f57, trim: 0x2b2d31 },
  { id: 'galon', menu: { name: 'Air Galon Isi Ulang', price: 7000 }, label: 'Tukang Air Galon', sign: 'AIR GALON', signColor: '#0b5fb0', signInk: '#ffffff', shouts: ['Galon… air galon!', 'Air isi ulang… galon!'], sound: 'none', cart: 'rack', load: 'galon', body: 0x3c5f8a, trim: 0x2b2d31 },
  { id: 'ketoprak', menu: { name: 'Ketoprak', price: 15000 }, label: 'Tukang Ketoprak', sign: 'KETOPRAK', signColor: '#5b2a17', signInk: '#ffe14d', shouts: ['Ketopraaak… ketoprak!', 'Ketoprak, lontong… pedes!'], sound: 'kentongan', cart: 'case', load: 'ketoprak', body: 0x2e7d5b, trim: 0xf0ece2, roof: 0xd9342b },
  { id: 'martabak', menu: { name: 'Martabak Manis', price: 35000 }, label: 'Tukang Martabak', sign: 'MARTABAK', signColor: '#0d0d0d', signInk: '#ff9f1c', shouts: ['Martabaaak!', 'Martabak manis, martabak telor!'], sound: 'wok', cart: 'stove', load: 'pancake', body: 0xf28c1b, trim: 0x111111, roof: 0x111111 },
  { id: 'tahutempe', menu: { name: 'Tahu Tempe', price: 5000 }, label: 'Tukang Tahu Tempe', sign: 'TAHU TEMPE', signColor: '#c9a227', signInk: '#2a1d0c', shouts: ['Tahu… tempe!', 'Tahu, tempe… seger, Bu!'], sound: 'none', cart: 'tray', load: 'tofu', body: 0x6b5a45, trim: 0x9a9a92 },
  { id: 'jamu', menu: { name: 'Jamu Kunyit Asam', price: 5000 }, label: 'Tukang Jamu', sign: 'JAMU', signColor: '#2f5d2a', signInk: '#ffd34d', shouts: ['Jamuuu… jamu!', 'Jamu… kunyit asem, beras kencur!'], sound: 'none', cart: 'jars', load: 'bottles', body: 0x7a5230, trim: 0xd9c9a3, roof: 0x2f5d2a, female: true },
  { id: 'cendol', menu: { name: 'Es Cendol', price: 8000 }, label: 'Tukang Cendol / Dawet', sign: 'ES CENDOL', signColor: '#3aa04a', signInk: '#ffffff', shouts: ['Cendol… dawet!', 'Es cendol… seger, dingin!'], sound: 'bowl', cart: 'jars', load: 'cendol', body: 0x3aa04a, trim: 0xf2f2ee, roof: 0xe8452c },
  { id: 'eskelapa', menu: { name: 'Es Kelapa Muda', price: 12000 }, label: 'Tukang Es Kelapa', sign: 'ES KELAPA MUDA', signColor: '#5a8f2b', signInk: '#ffffff', shouts: ['Es kelapa… kelapa muda!', 'Kelapa muda… seger!'], sound: 'none', cart: 'tray', load: 'coconut', body: 0x5a8f2b, trim: 0xe9e3d3, roof: 0x1fa3d9 },
  { id: 'telurgulung', menu: { name: 'Telur Gulung 5 tusuk', price: 5000 }, label: 'Tukang Telur Gulung', sign: 'TELUR GULUNG', signColor: '#ffcf33', signInk: '#b0161c', shouts: ['Telur gulung… gulung!', 'Telur gulung, seribuan!'], sound: 'sizzle', cart: 'stove', load: 'eggroll', body: 0xd9342b, trim: 0xf6f0e4 },
  { id: 'pempek', menu: { name: 'Pempek', price: 15000 }, label: 'Tukang Pempek', sign: 'PEMPEK PALEMBANG', signColor: '#8a1c1c', signInk: '#ffffff', shouts: ['Pempek… empek-empek!', 'Pempek kapal selam… cuko!'], sound: 'none', cart: 'case', load: 'pempek', body: 0xe9e3d3, trim: 0x8a1c1c, roof: 0xf2a516 },
  { id: 'mainan', menu: { name: 'Balon Mainan', price: 5000 }, label: 'Tukang Mainan Anak', sign: 'MAINAN', signColor: '#ff4f9a', signInk: '#ffffff', shouts: ['Mainan… mainan anak!', 'Balon, mainan… murah!'], sound: 'toy', cart: 'toys', load: 'toys', body: 0x2f86d6, trim: 0xf2c230 },
  { id: 'rongsok', label: 'Tukang Rongsok', sign: '', signColor: '#000000', signInk: '#ffffff', shouts: ['Rongsok… rongsok!', 'Besi tua, botol, kardus… dibeli!', 'Barang bekas… dibeli!'], sound: 'none', cart: 'junk', load: 'scrap', body: 0x7a5a3a, trim: 0x4a3a2a },
  { id: 'ikan', menu: { name: 'Ikan Nila 1 kg', price: 35000 }, label: 'Tukang Ikan', sign: 'IKAN SEGAR', signColor: '#0b5fb0', signInk: '#ffffff', shouts: ['Ikaaan… ikan!', 'Ikan seger, Bu… lele, nila!'], sound: 'horn', cart: 'tray', load: 'fish', body: 0x2a6f9e, trim: 0x9a9a92 },
  { id: 'jagung', menu: { name: 'Jagung Rebus', price: 7000 }, label: 'Tukang Jagung Rebus', sign: 'JAGUNG REBUS', signColor: '#f2c230', signInk: '#2f6b1f', shouts: ['Jagung… jagung rebus!', 'Jagung manis… anget!'], sound: 'none', cart: 'stove', load: 'corn', body: 0x3f7f2f, trim: 0xf2e7c4 },
  { id: 'kerupuk', menu: { name: 'Kerupuk Sebungkus', price: 5000 }, label: 'Tukang Kerupuk', sign: 'KERUPUK', signColor: '#e8452c', signInk: '#ffffff', shouts: ['Kerupuuuk… kerupuk!', 'Kerupuk, rengginang… renyah!'], sound: 'none', cart: 'tray', load: 'crackers', body: 0x8a6a4a, trim: 0x9a9a92 },
  { id: 'sol', label: 'Tukang Sol Sepatu', sign: 'SOL SEPATU', signColor: '#3b2a1a', signInk: '#f2e7c4', shouts: ['Sol sepatuuu… sol!', 'Sol, sol… sepatu, sandal!'], sound: 'tap', cart: 'cobbler', load: 'shoes', body: 0x6b4a2b, trim: 0x3b2a1a },
];
