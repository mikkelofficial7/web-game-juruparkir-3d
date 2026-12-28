// Refreshes the bundled OSM extracts in public/osm: per start place the start area
// (<id>.json) and the map from there out to GEO.reach (<id>-around.json).
// Run: npm run osm [-- <id>]
// Data © OpenStreetMap contributors, ODbL 1.0.
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';

const bundle = await build({
  stdin: { contents: `export * from './src/geo/GeoConfig'; export { overpassQuery } from './src/geo/OsmClient';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', write: false,
});
const { GEO, LOCATIONS, overpassQuery } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

const KEEP = /^(building|building:levels|height|highway|name|width|lanes|oneway|junction|sidewalk|footway|bridge|tunnel|layer|area|indoor|access|shop|amenity|office|tourism|religion|leisure|landuse|natural|waterway)$/;
const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;
const geom = (g, digits) => g?.map((p) => (p ? { lat: round(p.lat, digits), lon: round(p.lon, digits) } : null));
const points = (e) => [e, ...(e.geometry ?? []), ...(e.members ?? []).flatMap((m) => m.geometry ?? [])].filter((p) => p?.lat !== undefined);

/** Whether a shape comes within r metres, also where only the line between two points does. */
const crosses = (pts, away, r) => pts.some((p, i) => {
  if (away(p) < r) return true;
  const q = pts[i + 1];
  const n = q ? Math.ceil(Math.hypot(p.lat - q.lat, p.lon - q.lon) * 110574 / 50) : 0;
  for (let k = 1; k < n; k++) if (away({ lat: p.lat + ((q.lat - p.lat) * k) / n, lon: p.lon + ((q.lon - p.lon) * k) / n }) < r) return true;
  return false;
});

await mkdir('public/osm', { recursive: true });
const only = process.argv[2];
for (const loc of LOCATIONS.filter((l) => l.around && (!only || l.id === only))) {
  let json = null;
  for (let i = 0; !json && i < 24; i++) {
    const url = GEO.endpoints[i % GEO.endpoints.length];
    try {
      const res = await fetch(url, {
        method: 'POST', headers: { 'User-Agent': 'parking-sim-snapshot/1.0', Accept: '*/*' }, signal: AbortSignal.timeout(150000),
        body: new URLSearchParams({ data: overpassQuery(loc.lat, loc.lon, GEO.reach) }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      json = await res.json();
    } catch (e) {
      console.log(loc.id, url, String(e));
      // Go easy on them: asking again while blocked (429) makes the block longer.
      await new Promise((r) => setTimeout(r, String(e).includes('429') ? 300000 : 45000));
    }
  }
  if (!json) { process.exitCode = 1; continue; }
  const away = (p) => Math.hypot((p.lat - loc.lat) * 110574, (p.lon - loc.lon) * 111320 * Math.cos((loc.lat * Math.PI) / 180));
  const save = async (file, elements, digits) => {
    const out = elements.map((e) => ({
      type: e.type, id: e.id, lat: e.lat, lon: e.lon, nodes: e.tags?.highway ? e.nodes : undefined, geometry: geom(e.geometry, digits),
      members: e.members?.map((m) => ({ type: m.type, role: m.role, geometry: geom(m.geometry, digits) })),
      tags: Object.fromEntries(Object.entries(e.tags ?? {}).filter(([k]) => KEEP.test(k))),
    }));
    await writeFile('public/' + file, JSON.stringify({ attribution: '© OpenStreetMap contributors (ODbL)', fetched: new Date().toISOString().slice(0, 10), elements: out }));
    console.log(file, out.length, 'elements');
  };
  // Lines are cut 40 m past the start area (`startLimit`), so what ends before that is not needed twice.
  await save(loc.snapshot, json.elements.filter((e) => crosses(points(e), away, GEO.radius + 60)), 7);
  await save(loc.around, json.elements.filter((e) => points(e).some((p) => away(p) > GEO.radius)), 6);
  await new Promise((r) => setTimeout(r, 5000));
}
