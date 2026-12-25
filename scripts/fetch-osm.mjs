// Refreshes the bundled OSM extracts in public/osm. Run: npm run osm
// Data © OpenStreetMap contributors, ODbL 1.0.
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';

const bundle = await build({
  stdin: { contents: `export * from './src/geo/GeoConfig'; export { overpassQuery } from './src/geo/OsmClient';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', write: false,
});
const { GEO, LOCATIONS, overpassQuery } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

const KEEP = /^(building|building:levels|height|highway|name|width|lanes|oneway|junction|sidewalk|footway|bridge|tunnel|layer|area|indoor|access|shop|amenity|office|tourism|religion|leisure|landuse|natural|waterway)$/;
const r6 = (n) => Math.round(n * 1e7) / 1e7;
const geom = (g) => g?.map((p) => (p ? { lat: r6(p.lat), lon: r6(p.lon) } : null));

await mkdir('public/osm', { recursive: true });
const only = process.argv[2];
for (const loc of LOCATIONS.filter((l) => l.snapshot && (!only || l.id === only))) {
  let json = null;
  for (let i = 0; !json && i < 6; i++) {
    const url = GEO.endpoints[i % GEO.endpoints.length];
    try {
      const res = await fetch(url, {
        method: 'POST', headers: { 'User-Agent': 'parking-sim-snapshot/1.0', Accept: '*/*' }, signal: AbortSignal.timeout(90000),
        body: new URLSearchParams({ data: overpassQuery(loc.lat, loc.lon, GEO.radius) }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      json = await res.json();
    } catch (e) {
      console.log(loc.id, url, String(e));
      await new Promise((r) => setTimeout(r, 8000));
    }
  }
  if (!json) { process.exitCode = 1; continue; }
  const elements = json.elements.map((e) => ({
    type: e.type, id: e.id, lat: e.lat, lon: e.lon, nodes: e.tags?.highway ? e.nodes : undefined, geometry: geom(e.geometry),
    members: e.members?.map((m) => ({ type: m.type, role: m.role, geometry: geom(m.geometry) })),
    tags: Object.fromEntries(Object.entries(e.tags ?? {}).filter(([k]) => KEEP.test(k))),
  }));
  await writeFile('public/' + loc.snapshot, JSON.stringify({ attribution: '© OpenStreetMap contributors (ODbL)', fetched: new Date().toISOString().slice(0, 10), elements }));
  console.log(loc.id, elements.length, 'elements');
  await new Promise((r) => setTimeout(r, 5000));
}
