// The real places of Jakarta that have a model of their own (world/landmarks).
// Positions and footprints are measured from OpenStreetMap (LandmarkData);
// here is what each is called on the map, which parts are solid, and where the
// ordinary town must stay away. A new place: all steps are in RULE.md, section 9.

import { centroid, pointInPolygon, type P2 } from './geometry2d';
import { MEASURED, type Measured } from './LandmarkData';
import type { WorldFrame } from './Tiles';
import type { Building, MapData } from './types';

export type LandmarkId = keyof typeof MEASURED;
/** A measured outline by name, a rectangle x0, x1, z0, z1, or a circle, in metres in the site's own axes. */
export type Shape = string | [number, number, number, number] | { r: number; x?: number; z?: number };

interface Site {
  /** On the map; Indonesian, as people there call it. */
  name: string;
  /** What nobody walks through: shapes with their height. */
  solid?: Array<[Shape, number]>;
  /** Laid out by the model itself: no street trees, stalls or ordinary houses here. */
  clear?: Shape[];
  /** Part of a larger place that carries the name on the map. */
  part?: true;
}
const s = (name: string, solid: Site['solid'] = [], clear: Shape[] = []): Site => ({ name, solid, clear });
const part = (name: string, solid: Site['solid'] = [], clear: Shape[] = []): Site => ({ name, solid, clear, part: true });

export const LANDMARKS: Record<LandmarkId, Site> = {
  monas: s('Monumen Nasional', [['base', 6]], [{ r: 118 }]),
  selamatdatang: s('Bundaran HI', [['pond', 0.7]], [{ r: 49 }]),
  nationalmuseum: s('Museum Nasional', [['main', 9], [[-39, -23, 93, 114], 0.5]], [[-61, 61, 80, 118]]),
  istiqlal: s('Masjid Istiqlal', [['main', 33], [[-23, 17, 62, 104], 22], [{ r: 4, x: -104, z: 132 }, 66]], ['outline', [-108, -23, 60, 140]]),
  cathedral: s('Gereja Katedral', [['main', 20]], [[-22, 22, 33, 44]]),
  immanuel: s('Gereja Immanuel', [['main', 12]], [[-22, 22, 21, 36]]),
  irian: s('Lapangan Banteng', [[[-5.4, 5.4, -7, 9], 4.5]], [[-78, 78, -46, 86]]),
  kesenian: s('Gedung Kesenian Jakarta', [['main', 12]], [[-18, 18, 38, 50]]),
  gambir: s('Stasiun Gambir', [[[-66, 80, -14, 14], 15]], [[-86, 86, -24, 36]]),
  gbk: s('Stadion Utama GBK', [['main', 40]]),
  moja: part('MOJA Museum', [[[-15, 15, -5, 5], 6]], [[-18, 18, -8, 16]]),
  suropati: s('Taman Suropati', [[{ r: 8 }, 0.6]], [{ r: 24 }]),
  mentengpark: s('Taman Menteng', [[{ r: 9, x: -24, z: 28 }, 0.8], [[24, 38, -50, -28], 6], [[44, 58, -50, -28], 6]], [{ r: 20, x: -24, z: 28 }, { r: 17, x: 28, z: 24 }, [20, 62, -54, -24]]),
  kodok: s('Taman Kodok Menteng', [[{ r: 5 }, 0.6]], ['main']),
  situlembang: s('Taman Situ Lembang', [], ['main']),
  masjidsundakelapa: s('Masjid Agung Sunda Kelapa', [['main', 9]], [[-24, 24, 29, 58]]),
  proklamator: s('Taman Proklamator', [[[-20, 20, -7, 8], 1.1], [[-15, 15, -6, -2.5], 12]], [[-30, 30, -20, 26], { r: 9, x: -42.9, z: 1.7 }]),
  joang: s("Gedung Joang '45", [['main', 9], ['wing', 6]], [[-14, 14, 5, 16]]),
  tim: s('Taman Ismail Marzuki', [['main', 52]], [[7, 20, -100, 100]]),
  teaterjakarta: part('Teater Jakarta', [['main', 26], ['hall', 14]]),
  planetarium: part('Planetarium Jakarta', [[{ r: 17 }, 24]], ['main']),
  sumpahpemuda: s('Museum Sumpah Pemuda', [['main', 6]], [[-10, 10, 16, 26]]),
  sasmitaloka: s('Museum Sasmita Loka Ahmad Yani', [['main', 6]], [[-9, 9, 10, 18]]),
  arjuna: s('Patung Arjuna Wijaya', [['pond', 0.8]], ['pond']),
  sarinah: s('Sarinah', [['main', 24]], [[-46, 46, 44, 56]]),
  plazaindonesia: s('Plaza Indonesia', [['main', 26]]),
  grandindonesia: s('Grand Indonesia', [['main', 52], ['east', 34], ['west', 34], ['bca', 230], ['kempinski', 215]]),
  tosari: s('Halte Tosari', [[[-70, 60, -4, 4], 5]], [[-76, 76, -6, 6]]),
  pinisi: s('Jembatan Pinisi', [[{ r: 1.2 }, 5], [[13, 59, -3.4, 1.8], 5], [{ r: 0.6, z: 27 }, 6], [{ r: 0.6, z: -27 }, 6], [[56, 84, 27.2, 30.8], 2], [[56, 84, -30.8, -27.2], 2], [[-13.6, -7, 27.4, 30.6], 3], [[-13.6, -7, -30.6, -27.4], 3]], [[-5, 62, -5, 5], [-15, 85, 26, 32], [-15, 85, -32, -26]]),
  chillax: s('Chillax Sudirman', [['main', 6], ['b', 7.4], ['c', 7.4]], [[-20, 12, -15, 50]]),
  rscm: s('RSCM', [['main', 14]], [[-79, 79, 13, 24]]),
  museumbi: s('Museum Bank Indonesia', [['main', 15]]),
  mandiri: s('Museum Mandiri', [['main', 17]]),
  stakota: s('Stasiun Jakarta Kota', [[[-57, 57, 58, 95], 14]], ['main', [-57, 57, 95, 116]]),
  fatahillah: s('Museum Fatahillah', [['main', 11]], [[-52, 52, 13, 21]]),
  tamanfatahillah: s('Taman Fatahillah', [[{ r: 3, x: -1.5, z: -11 }, 6]], ['main']),
  wayang: s('Museum Wayang', [['main', 13], ['north', 13]]),
  senirupa: s('Museum Seni Rupa dan Keramik', [['main', 10]], [[-38, 38, 34, 50]]),
  bahari: s('Museum Bahari', [['main', 13]], [[-78, 78, 6, 16]]),
  syahbandar: s('Menara Syahbandar', [['main', 14]], [{ r: 13 }]),
  sundakelapa: s('Pelabuhan Sunda Kelapa', [], [[-420, 420, 225, 242]]),
  glodok: s('Glodok', [[[-8.4, -6.4, -1, 1], 9], [[6.4, 8.4, -1, 1], 9], [[-28, -13, -12, 8], 12]], [[-30, 12, -13, 10]]),
  petak9: s('Petak Sembilan', [[[-4.4, -3.4, -0.6, 0.6], 6], [[3.4, 4.4, -0.6, 0.6], 6]], [[-9, 9, -62, 30]]),
  dharmabhakti: s('Vihara Dharma Bhakti', [[[-17, 15, -44, 6], 8]], ['main', [-18, 16, 4, 48]]),
  pasarbaru: s('Pasar Baru', [[[-9, -4.6, -2.4, 2.4], 13], [[4.6, 9, -2.4, 2.4], 13]], [[-13, 13, -8, 8]]),
  tekstil: s('Museum Tekstil', [['main', 7]], [[-16, 16, 24, 50]]),
  mbloc: s('M Bloc Space', [['main', 7.5]], [[-70, 70, 7, 14]]),
  littletokyo: s('Little Tokyo Blok M', [[[-5.2, -4.4, -0.5, 0.5], 7], [[4.4, 5.2, -0.5, 0.5], 7]], [[-8, 8, -36, 36]]),
  blokm: s('Blok M', [['main', 28]]),
  senayancity: s('Senayan City', [['main', 27], ['sctv', 81], ['panin', 95], ['residence', 92]]),
  pemuda: s('Patung Pemuda Membangun', [[{ r: 17 }, 0.6], [{ r: 5 }, 6]], [{ r: 24 }]),
  dirgantara: s('Patung Dirgantara', [[{ r: 5, z: -5.5 }, 9]], [{ r: 9.5 }]),
  satriamandala: s('Museum Satriamandala', [['main', 7]], [[-48, 48, 31, 62]]),
  pacificplace: s('Pacific Place', [['main', 32], ['ritz', 140]]),
  bej: s('SCBD', [['main', 14], ['one', 130], ['two', 130]]),
  equity: part('Equity Tower', [['main', 220]]),
  arthagraha: part('Artha Graha', [['main', 104]]),
  pcp: part('Pacific Century Place', [['main', 209]]),
  treasury: part('Treasury Tower', [['main', 280]]),
  energy: part('The Energy', [['main', 217]]),
  sequis: part('Sequis Tower', [['main', 206]]),
  prosperity: part('Prosperity Tower', [['main', 205]]),
  langham: part('The Langham', [['main', 175]]),
  infinity8: part('District 8', [['main', 205]]),
  hutankota: s('Hutan Kota by Plataran', [['main', 9]], [[-34, 34, -44, 44]]),
  centralpark: s('Central Park Mall', [['main', 38], ['apl', 156], ['pullman', 129]]),
  aquarium: s('Jakarta Aquarium & Safari', [['main', 34], ['office', 170], ['flats', 140]]),
  macan: s('Museum MACAN', [['main', 111]]),
  kemangvillage: s('Kemang Village', [['main', 37], ['bloomington', 170], ['cosmo', 159], ['tiffany', 178], ['hotel', 96], ['school', 78]]),
  pim: s('Pondok Indah Mall', [['main', 25]]),
  pim2: part('Pondok Indah Mall 2', [['main', 24]]),
  pim3: part('Pondok Indah Mall 3', [['main', 24]]),
  tebet: s('Tebet Eco Park', [], [[-20, 20, -40, 128], { r: 14, x: -8, z: -74 }]),
  cattleya: s('Taman Cattleya', [[{ r: 11 }, 0.6]], [{ r: 30 }]),
  langsat: s('Taman Langsat', [], ['pond', { r: 9, x: 6, z: 32 }]),
  ayodia: s('Taman Ayodia', [], ['main']),
  kalibata: s('Taman Makam Pahlawan Kalibata', [[{ r: 8, z: -5 }, 12], [[-21, -15, -5, 1], 14], [[15, 21, -5, 1], 14]], [[-62, 62, -26, 32]]),
  lubangbuaya: s('Monumen Pancasila Sakti', [[[-17, 17, -7, 9], 8]], [[-46, 46, -22, 52]]),
  layang: s('Museum Layang-Layang', [['main', 8]], [[-14, 14, 12, 22]]),
  ragunan: s('Taman Margasatwa Ragunan', [[{ r: 8.8 }, 1.3]], [{ r: 25 }, [-42, 42, -40, -24]]),
  schmutzer: part('Pusat Primata Schmutzer', [[[-12.6, -5.4, 22.4, 27.4], 4], [[5.4, 12.6, 22.4, 27.4], 4], [[-2.2, 2.2, 12.3, 15.7], 4]], [{ r: 34 }]),
  setubabakan: s('Setu Babakan', [-28, -9.4, 9.4, 28].map((z) => [[79, 91, z - 6, z + 6], 5]), [[52, 100, -40, 40]]),
  keongemas: s('Teater Keong Emas', [['main', 16]]),
  istanaanak: s('Istana Anak-Anak Indonesia', [['main', 14]], [[-16, 46, -40, 40]]),
  tuguapi: s('Taman Mini Indonesia Indah', [[{ r: 12.8 }, 0.5]], [{ r: 21 }]),
  sasono: part('Sasono Utomo', [[[-24, 24, -30, 26], 16]], ['main']),
  purnabhakti: part('Museum Purna Bhakti Pertiwi', [['main', 14]]),
  aviary: part('Taman Burung', [['main', 16]]),
  keprajuritan: part('Museum Keprajuritan', [['main', 9]]),
  archipelago: part('Danau Miniatur Arsipel'),
  padang: part('Anjungan Sumatera Barat', [['main', 7]]),
  batak: part('Anjungan Sumatera Utara', [['main', 7]]),
  lombok: part('Anjungan Nusa Tenggara Barat', [['main', 6]]),
  dufan: s('Dunia Fantasi', [[[-22, -6, -6, 4], 14], [[6, 22, -6, 4], 14]], [[-30, 30, -10, 22]]),
  bianglala: part('Bianglala', [[[-6, 6, -5, 5], 5]], [{ r: 20 }]),
  halilintar: part('Halilintar', [], [[-40, 40, -24, 24]]),
  istanaboneka: part('Istana Boneka', [['main', 12]]),
  turangga: part('Turangga-Rangga', [[{ r: 10 }, 7]]),
  seaworld: s('Sea World Ancol', [['main', 12]]),
  ancolbeach: s('Pantai Ancol', [], [[-60, 60, -46, 30]]),
  ancol: s('Taman Impian Jaya Ancol', [[{ r: 12.7 }, 0.6]], [{ r: 20 }]),
  ecopark: s('Allianz Ecopark', [['main', 12]], [{ r: 24, z: 70 }]),
  pasarseni: s('Pasar Seni Ancol', [[[6, 14, -24, 22], 5], [{ r: 1.1, z: 29 }, 3]], [[-34, 34, -34, 36]]),
  mangrove: s('Taman Wisata Alam Angke Kapuk', [], ['main']),
  pantjoran: s('Pantjoran PIK', [['main', 13]], [[-24, 24, -14, 34]]),
  cove: s('Cove at Batavia PIK', [['main', 9]], [[-30, 30, -30, 34]]),
  sanantonio: s('San Antonio Beach PIK 2', [], [[-70, 70, -46, 46]]),
};

/** Every place people ask for by name, and the model it stands in. */
export const PLACES: Record<string, LandmarkId> = {
  'National Monument (Monas)': 'monas', 'Bundaran HI': 'selamatdatang', 'Kota Tua': 'tamanfatahillah', 'National Museum of Indonesia': 'nationalmuseum',
  'Istiqlal Mosque': 'istiqlal', 'Cathedral of Our Lady of the Assumption, Jakarta': 'cathedral', 'Gelora Bung Karno Main Stadium': 'gbk', 'Ancol Taman Impian': 'ancol',
  'Lapangan Banteng': 'irian', 'Suropati Park': 'suropati', 'Taman Mini Indonesia Indah': 'tuguapi', 'Museum MACAN': 'macan', 'Museum Bank Indonesia': 'museumbi',
  'Pelabuhan Sunda Kelapa Jakarta': 'sundakelapa', Sarinah: 'sarinah', 'San Antonio Beach PIK 2': 'sanantonio', 'Selamat Datang Monument': 'selamatdatang',
  'Arjuna Wijaya Statue': 'arjuna', 'West Irian Liberation Monument': 'irian', 'Taman Proklamator': 'proklamator', 'Patung Pemuda Membangun': 'pemuda',
  'Monumen Patung Dirgantara': 'dirgantara', 'Satriamandala Museum': 'satriamandala', 'MOJA Museum': 'moja', 'Museum Layang-layang Indonesia': 'layang',
  'Sasmita Loka Ahmad Yani Museum': 'sasmitaloka', 'Tebet Eco Park': 'tebet', 'Menteng Park': 'mentengpark', 'Central Park Mall': 'centralpark', 'Ragunan Zoo': 'ragunan',
  'Setu Babakan (Betawi Cultural Village)': 'setubabakan', 'Taman Ismail Marzuki (TIM)': 'tim', 'Jakarta History Museum (Museum Fatahillah)': 'fatahillah', 'Wayang Museum': 'wayang',
  'Museum of Fine Arts and Ceramics': 'senirupa', 'Maritime Museum (Museum Bahari)': 'bahari', 'Menara Syahbandar': 'syahbandar', 'Glodok (Chinatown)': 'glodok',
  'Petak Sembilan': 'petak9', 'Dharma Bhakti Temple (Vihara Dharma Bhakti)': 'dharmabhakti', 'Pasar Baru': 'pasarbaru', 'Blok M (Little Tokyo / M Bloc Space)': 'mbloc',
  'Senayan City': 'senayancity', 'Plaza Indonesia': 'plazaindonesia', 'Grand Indonesia': 'grandindonesia', 'SCBD (Sudirman Central Business District)': 'bej',
  'Taman Fatahillah': 'tamanfatahillah', 'Hutan Kota by Plataran': 'hutankota', 'Mangrove Ecotourism Centre (Taman Wisata Alam Angke Kapuk)': 'mangrove', 'Pantjoran PIK': 'pantjoran',
  'Cove at Batavia PIK': 'cove', 'Jakarta Aquarium & Safari': 'aquarium', 'Dufan (Dunia Fantasi)': 'dufan', 'Sea World Ancol': 'seaworld', 'Taman Impian Jaya Ancol Beach': 'ancolbeach',
  'Allianz Ecopark': 'ecopark', 'Pasar Seni Ancol': 'pasarseni', 'Taman Cattleya': 'cattleya', 'Taman Langsat': 'langsat', 'Taman Ayodia': 'ayodia', 'Situ Lembang Park': 'situlembang',
  'Taman Kodok Menteng': 'kodok', 'Gedung Kesenian Jakarta': 'kesenian', 'Immanuel Church (Gereja Immanuel)': 'immanuel', 'Sunda Kelapa Grand Mosque': 'masjidsundakelapa',
  'Museum Mandiri': 'mandiri', 'Museum Tekstil (Textile Museum)': 'tekstil', "Gedung Joang '45": 'joang', 'Museum Sumpah Pemuda (Youth Pledge Museum)': 'sumpahpemuda',
  'Lubang Buaya (Monumen Pancasila Sakti)': 'lubangbuaya', "Kalibata Heroes' Cemetery": 'kalibata', 'Stasiun Jakarta Kota': 'stakota', 'Stasiun Gambir': 'gambir',
  'Halte TransJakarta Tosari': 'tosari', 'Jembatan Pinisi (Pinisi Bridge)': 'pinisi', 'Chillax Sudirman': 'chillax', 'Kemang Village': 'kemangvillage', 'Pacific Place': 'pacificplace',
  'Pondok Indah Mall': 'pim', RSCM: 'rscm',
};

export const measured = (id: LandmarkId): Measured => MEASURED[id];

/** A landmark standing on the map: its middle and the way its front looks, in the map's own axes. */
export interface PlacedLandmark extends P2 {
  id: LandmarkId;
  yaw: number;
  /** From the middle to the furthest corner. */
  reach: number;
}

/** Outline of a shape in the site's own axes. */
export function outline(id: LandmarkId, shape: Shape): Array<[number, number]> {
  if (Array.isArray(shape)) return [[shape[0], shape[3]], [shape[1], shape[3]], [shape[1], shape[2]], [shape[0], shape[2]]];
  if (typeof shape === 'object') return Array.from({ length: 16 }, (_, i) => [(shape.x ?? 0) + Math.sin((i * Math.PI) / 8) * shape.r, (shape.z ?? 0) + Math.cos((i * Math.PI) / 8) * shape.r]);
  const f = measured(id).rings[shape];
  return Array.from({ length: f.length / 2 }, (_, i) => [f[i * 2], f[i * 2 + 1]]);
}

/** Where a landmark stands in the lot frame. */
export function placeLandmark(id: LandmarkId, wf: WorldFrame): PlacedLandmark {
  const m = measured(id), g = wf.proj.toLocal(m.lat, m.lon), at = wf.toLot(g);
  const f = wf.toLot({ x: g.x + Math.sin(m.yaw), z: g.z + Math.cos(m.yaw) });
  const reach = Math.max(10, ...Object.values(m.rings).flatMap((r) => r.map((_, i) => (i % 2 ? 0 : Math.hypot(r[i], r[i + 1])))));
  return { id, ...at, yaw: Math.atan2(f.x - at.x, f.z - at.z), reach: Math.min(reach, 420) };
}
export function toMap(p: PlacedLandmark, [x, z]: [number, number]): P2 {
  const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
  return { x: p.x + x * c + z * s, z: p.z - x * s + z * c };
}

const IDS = Object.keys(LANDMARKS) as LandmarkId[];

/**
 * Put the real places on a stretch of map (in the lot frame): the ordinary
 * buildings they replace go, their own solid parts come in. `owns` says
 * whether a point belongs to this stretch, so each stands in just one.
 */
export function addLandmarks(map: MapData, wf: WorldFrame, owns: (lot: P2) => boolean): MapData {
  const middle = map.roads[0]?.pts[0] ?? map.buildings[0]?.ring[0] ?? { x: 0, z: 0 };
  const near = IDS.map((id) => placeLandmark(id, wf)).filter((p) => owns(p) || Math.hypot(p.x - middle.x, p.z - middle.z) < p.reach + 900);
  if (!near.length) return map;
  const gone = new Set(near.flatMap((p) => measured(p.id).osm));
  const clear: P2[][] = [], clearOf: LandmarkId[] = [], solid: Building[] = [];
  for (const p of near) {
    const site = LANDMARKS[p.id];
    const feet = (site.solid ?? []).map(([shape, height], i): Building => ({
      id: -(IDS.indexOf(p.id) * 16 + i + 1), ring: outline(p.id, shape).map((q) => toMap(p, q)), use: 'civic', name: site.name, levels: Math.max(1, Math.round(height / 4)), height, heightTagged: true, landmark: p.id,
    }));
    clear.push(...feet.map((b) => b.ring), ...(site.clear ?? []).map((c) => outline(p.id, c).map((q) => toMap(p, q))));
    while (clearOf.length < clear.length) clearOf.push(p.id);
    if (owns(p)) solid.push(...feet);
  }
  const covered = (b: Building) => gone.has(b.id) || clear.some((r) => pointInPolygon(centroid(b.ring), r));
  return { ...map, buildings: [...map.buildings.filter((b) => !covered(b)), ...solid], landmarks: near.filter(owns), clear, clearOf };
}
