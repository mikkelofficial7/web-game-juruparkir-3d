// Measures the real landmarks: position, direction and footprints from
// OpenStreetMap, written in metres to src/geo/LandmarkData.ts.
// Run: npm run landmarks. Data © OpenStreetMap contributors, ODbL 1.0.
import { writeFile } from 'node:fs/promises';

// id: [main element or [lat, lon], compass direction the front looks to, other parts by name].
// The direction is turned to the nearest side of the main footprint.
const SITES = {
  monas: ['w1159084257', 0, { base: 'w1158719601' }],
  selamatdatang: [[-6.194979, 106.823073], 0, { pond: 'w48128485' }],
  nationalmuseum: ['r9123397', 90, { statue: 'w1472988297' }],
  istiqlal: ['w850564209', 113, { outline: 'w850564211', dome: 'w850564210' }],
  cathedral: ['w97196698', 243],
  immanuel: ['w157567263', 263],
  irian: ['w748910286', 153, { theatre: 'w748910293', pond: 'w748910299' }],
  kesenian: ['w155112805', 242],
  gambir: ['w28702844', 73, { hall: 'w201183532' }],
  gbk: ['w682984153', 90],
  moja: [[-6.217657, 106.803402], 150],
  suropati: ['w28193017', 0],
  mentengpark: ['w28193134', 0],
  kodok: ['w28679843', 0],
  situlembang: ['w18084118', 0],
  masjidsundakelapa: ['w122140803', 114],
  proklamator: [[-6.202950, 106.846560], 45, { tugu: [-6.203213, 106.846852] }],
  joang: ['w485992342', 180, { wing: 'w485992341' }],
  tim: ['w1089094598', 225],
  teaterjakarta: ['w485269892', 247, { hall: 'w483594689' }],
  planetarium: ['r14502452', 225],
  sumpahpemuda: ['w120553975', 58],
  sasmitaloka: ['w123379336', 99],
  arjuna: [[-6.180037, 106.822812], 270, { pond: 'w256807122' }],
  sarinah: ['w97550317', 270, { tower: 'w1514023978' }],
  plazaindonesia: ['w538319726', 90, { keraton: 'w120691324', hyatt: 'w538319724', office: 'w483368939' }],
  grandindonesia: ['w120691276', 90, { east: 'w120691243', west: 'w120691365', bridge: 'w168526553', bca: 'w492250605', kempinski: 'w1340527906', all: 'w974882100' }],
  tosari: ['w1225962464', 90],
  pinisi: [[-6.212720, 106.819888], 120, { halte: 'w1015511827' }],
  chillax: ['w494146329', 297, { b: 'w483343146', c: 'w120827468' }],
  rscm: ['w485997960', 133],
  museumbi: ['r7226303', 75],
  mandiri: ['w491989916', 75],
  stakota: ['w491989950', 255],
  fatahillah: ['w491991896', 345],
  tamanfatahillah: ['w368542626', 165],
  wayang: ['w28802067', 75, { north: 'w368542625' }],
  senirupa: ['r5476480', 255],
  bahari: ['w210917182', 47, { outline: 'w1597587979' }],
  syahbandar: ['w157513638', 255],
  sundakelapa: ['w1433576940', 270, { river: 'w28801690' }],
  glodok: [[-6.142560, 106.814655], 127],
  petak9: [[-6.143000, 106.813288], 19],
  dharmabhakti: ['w514126277', 195],
  pasarbaru: [[-6.165526, 106.834667], 152],
  tekstil: ['w121706048', 170],
  mbloc: ['w498427722', 270],
  littletokyo: [[-6.243900, 106.802300], 90],
  blokm: ['w516775426', 0, { hub: 'w539176312' }],
  senayancity: ['w48036723', 90, { sctv: 'w1408408526', panin: 'w1408408527', residence: 'w1335039740' }],
  pemuda: [[-6.229319, 106.799422], 45],
  dirgantara: [[-6.243079, 106.843564], 0],
  satriamandala: ['w156830022', 57],
  pacificplace: ['w125583159', 270, { ritz: 'w1039442041', a: 'w1244589748', b: 'w1244589747' }],
  bej: ['w228375370', 315, { one: 'w176438166', two: 'w176438165' }],
  equity: ['w227442906', 180], arthagraha: ['w122152224', 270], pcp: ['w498714773', 270], treasury: ['w513330873', 0],
  energy: ['w122159999', 0], sequis: ['w513514530', 0], prosperity: ['w498714774', 0], langham: ['w513330871', 0], infinity8: ['w513330880', 0],
  hutankota: ['w754513774', 0],
  centralpark: ['w277664694', 222, { apl: 'w277665612', pullman: 'w277662900' }],
  aquarium: ['w463407970', 135, { office: 'w662240402', flats: 'w662240401' }],
  macan: ['w510896714', 180],
  kemangvillage: ['w1219363049', 270, { empire: 'w483352354', infinity: 'w483352329', intercon: 'w483352383', bloomington: 'w483584968', hotel: 'w483352346', cosmo: 'w483411154', tiffany: 'w483411146', school: 'w483352374' }],
  pim: ['w83489551', 270],
  pim2: ['w83489722', 90],
  pim3: ['w547850021', 60],
  tebet: [[-6.238850, 106.852600], 0, { north: 'w28259160', south: 'w1268320079' }],
  cattleya: ['w156917687', 0],
  langsat: ['w29051018', 0, { pond: 'w1479660617' }],
  ayodia: ['w545382177', 180, { pond: 'w543755414', stage: 'w543757583' }],
  kalibata: [[-6.257840, 106.847003], 0],
  lubangbuaya: [[-6.290300, 106.908500], 335, { all: 'w155945936' }],
  layang: ['w316619399', 180],
  ragunan: [[-6.306900, 106.820050], 0, { all: 'w29416354' }],
  schmutzer: ['w523214647', 0],
  setubabakan: ['w866500128', 0],
  keongemas: ['w197150654', 270],
  istanaanak: ['w496878076', 0],
  tuguapi: [[-6.302059, 106.889854], 270],
  sasono: ['w197150651', 270],
  purnabhakti: ['w432786733', 90],
  aviary: ['w301440100', 0],
  keprajuritan: ['w196953666', 0],
  archipelago: ['w28999936', 0, { ship: 'w501924204' }],
  padang: ['w197726841', 180], batak: ['w197726843', 180], lombok: ['w498462980', 0],
  dufan: [[-6.125900, 106.833100], 180],
  bianglala: [[-6.123507, 106.831764], 90],
  halilintar: [[-6.122300, 106.833840], 90],
  istanaboneka: ['w492937354', 45],
  turangga: ['w492937369', 0],
  seaworld: ['w492937324', 210],
  ancolbeach: ['w511418057', 0, { lagoon: 'w203570718', gazebo: 'w203570739' }],
  ancol: [[-6.123367, 106.841092], 180],
  ecopark: ['w211339036', 0, { lake: 'w328300737' }],
  pasarseni: ['w511421880', 0],
  mangrove: ['w671727519', 0, { tower: [-6.103660, 106.732626], tower2: [-6.104157, 106.734663] }],
  pantjoran: ['w1268319542', 315, { pagoda: [-6.089048, 106.741941] }],
  cove: ['w1324275907', 0],
  sanantonio: [[-6.064133, 106.694296], 0],
};
const EP = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function overpass(query) {
  let last;
  for (let i = 0; i < 8; i++) {
    try {
      const res = await fetch(EP[i % EP.length], { method: 'POST', headers: { 'User-Agent': 'parking-sim-snapshot/1.0', Accept: '*/*' }, signal: AbortSignal.timeout(90000), body: new URLSearchParams({ data: query }) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return (await res.json()).elements;
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 5000 + i * 4000));
    }
  }
  throw last;
}

const refs = [...new Set(Object.values(SITES).flatMap(([m, , p = {}]) => [m, ...Object.values(p)]).filter((x) => typeof x === 'string'))];
const ids = (t) => refs.filter((r) => r[0] === t).map((r) => r.slice(1)).join(',');
const found = new Map((await overpass(`[out:json][timeout:80];(way(id:${ids('w')});relation(id:${ids('r')}););out geom;`)).map((e) => [e.type[0] + e.id, e]));

/** Outer edge of a way, or of a relation whose edge comes in pieces. */
function edge(ref) {
  const e = found.get(ref);
  if (!e) throw new Error('not in OpenStreetMap any more: ' + ref);
  if (e.geometry) return e.geometry;
  const left = e.members.filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry);
  const same = (a, b) => a.lat === b.lat && a.lon === b.lon;
  const rings = [];
  while (left.length) {
    const ring = left.shift().slice();
    for (let i = 0; i < left.length && !same(ring[0], ring[ring.length - 1]);) {
      const p = left[i], end = ring[ring.length - 1];
      if (same(p[0], end) || same(p[p.length - 1], end)) {
        ring.push(...(same(p[0], end) ? p : p.slice().reverse()).slice(1));
        left.splice(i, 1);
        i = 0;
      } else i++;
    }
    rings.push(ring);
  }
  return rings.sort((a, b) => b.length - a.length)[0];
}
const rad = Math.PI / 180;
/** Metres east and south of a point, with the same scale as src/geo/Projection.ts. */
function flat(lat0, lon0) {
  const f = lat0 * rad;
  const mLat = 111132.92 - 559.82 * Math.cos(2 * f) + 1.175 * Math.cos(4 * f), mLon = 111412.84 * Math.cos(f) - 93.5 * Math.cos(3 * f);
  return { to: (g) => [(g.lon - lon0) * mLon, -(g.lat - lat0) * mLat], from: ([x, z]) => ({ lat: lat0 - z / mLat, lon: lon0 + x / mLon }) };
}
const open = (r) => (r.length > 1 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 0.02 ? r.slice(0, -1) : r);
/** Smallest box round a ring: direction of one side, middle, half sizes. */
function box(r) {
  let best = null;
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 0.3) return;
    const [ux, uz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const s = r.map(([x, z]) => x * ux + z * uz), t = r.map(([x, z]) => -x * uz + z * ux);
    const [a, b, c, d] = [Math.min(...s), Math.max(...s), Math.min(...t), Math.max(...t)];
    if (!best || (b - a) * (d - c) < best.area) best = { area: (b - a) * (d - c), dir: Math.atan2(uz, ux), at: [((a + b) / 2) * ux - ((c + d) / 2) * uz, ((a + b) / 2) * uz + ((c + d) / 2) * ux] };
  });
  return best;
}
const r1 = (n) => Math.round(n * 10) / 10 + 0;
const out = [];
for (const [id, [main, front, parts = {}]] of Object.entries(SITES)) {
  // Yaw: the front looks to (sin yaw, cos yaw) in metres east and south.
  let yaw = Math.PI - front * rad, at, half = null;
  if (typeof main === 'string') {
    const g = edge(main), f = flat(g[0].lat, g[0].lon), r = open(g.map(f.to)), b = box(r);
    const sides = [0, 1, 2, 3].map((k) => b.dir + (k * Math.PI) / 2).map((d) => Math.atan2(Math.cos(d), Math.sin(d)));
    yaw = sides.reduce((m, y) => (Math.cos(y - yaw) > Math.cos(m - yaw) ? y : m));
    at = f.from(b.at);
  } else at = { lat: main[0], lon: main[1] };
  const f = flat(at.lat, at.lon), c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (g) => { const [x, z] = f.to(g); return [r1(x * c - z * s), r1(x * s + z * c)]; };
  const ring = (ref) => open(edge(ref).map(local)).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.35);
  const rings = {}, levels = {};
  const all = { ...(typeof main === 'string' ? { main } : {}), ...parts };
  for (const [k, ref] of Object.entries(all)) {
    rings[k] = typeof ref === 'string' ? ring(ref) : [local({ lat: ref[0], lon: ref[1] })];
    const t = (typeof ref === 'string' && found.get(ref).tags) || {};
    const h = parseFloat(t.height) || (parseFloat(t['building:levels']) || 0) * 3.7;
    if (h) levels[k] = r1(h);
  }
  if (rings.main) half = [Math.max(...rings.main.map((p) => Math.abs(p[0]))), Math.max(...rings.main.map((p) => Math.abs(p[1])))];
  const osm = Object.values(all).filter((x) => typeof x === 'string').map((x) => +x.slice(1));
  out.push(`  ${id}: { lat: ${at.lat.toFixed(7)}, lon: ${at.lon.toFixed(7)}, yaw: ${yaw.toFixed(4)}, half: ${JSON.stringify(half ?? [0, 0])}, osm: ${JSON.stringify(osm)}, high: ${JSON.stringify(levels).replace(/"/g, '')},\n    rings: { ${Object.entries(rings).map(([k, r]) => `${k}: ${JSON.stringify(r.flat())}`).join(', ')} } },`);
  console.log(id.padEnd(18), at.lat.toFixed(5), at.lon.toFixed(5), 'front', String(Math.round(((180 - yaw / rad) % 360 + 360) % 360)).padStart(3), half ? half.map((h) => (h * 2).toFixed(0)).join('x') : 'point', JSON.stringify(levels));
}
await writeFile('src/geo/LandmarkData.ts', `// Written by scripts/fetch-landmarks.mjs (npm run landmarks): do not edit by hand.
// Data © OpenStreetMap contributors, ODbL 1.0.
//
// lat/lon: middle of the main footprint. yaw: its front looks to (sin yaw, cos yaw)
// in metres east and south. rings: x, z, x, z… in metres, x to the right and z toward
// someone standing in front. high: mapped heights in metres.

export interface Measured {
  lat: number;
  lon: number;
  yaw: number;
  half: number[];
  osm: number[];
  high: Record<string, number>;
  rings: Record<string, number[]>;
}

export const MEASURED = {
${out.join('\n')}
} satisfies Record<string, Measured>;
`);
