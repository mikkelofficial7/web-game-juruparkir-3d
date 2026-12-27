// Prints the KELURAHAN rows for src/geo/GeoConfig.ts around one start place, from BMKG.
// Run: npm run kelurahan -- <location id> <kecamatan code> [more codes]
// e.g. npm run kelurahan -- kemang 31.74.03 31.74.06
// Give the kecamatan of the place and those around it (Kemendagri codes).
import { build } from 'esbuild';

const bundle = await build({ entryPoints: ['src/geo/GeoConfig.ts'], bundle: true, format: 'esm', write: false });
const { KELURAHAN, LOCATIONS } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

const REACH = 4.05; // km
const [id, ...districts] = process.argv.slice(2);
const loc = LOCATIONS.find((l) => l.id === id);
if (!loc || !districts.length || !districts.every((d) => /^\d\d\.\d\d\.\d\d$/.test(d))) {
  console.error(`Usage: npm run kelurahan -- <${LOCATIONS.map((l) => l.id).join('|')}> <kecamatan code like 31.74.03> [more codes]`);
  process.exit(1);
}

const have = new Set(KELURAHAN.map((k) => k[0]));
const rows = [];
for (const d of districts) {
  // Kelurahan count up from 1001, desa from 2001, until BMKG knows no more.
  for (const first of [1001, 2001]) {
    for (let n = first; ; n++) {
      const res = await fetch(`https://www.bmkg.go.id/publik/cuaca/${d}.${n}`, { signal: AbortSignal.timeout(15000) });
      await new Promise((r) => setTimeout(r, 1100)); // go easy on their server
      const k = res.ok ? (await res.json().catch(() => null))?.lokasi : null;
      if (!k?.desa) {
        if (res.status === 429 || res.status >= 500) throw new Error(`BMKG: HTTP ${res.status}, try again later`);
        break;
      }
      const km = Math.hypot(k.lat - loc.lat, k.lon - loc.lon) * 110.6;
      if (km <= REACH) rows.push({ km, code: k.adm4, name: k.desa, lat: +k.lat.toFixed(4), lon: +k.lon.toFixed(4) });
    }
  }
}
rows.sort((a, b) => a.km - b.km);
for (const r of rows) {
  const line = `  ['${r.code}', '${r.name.replace(/'/g, "\\'")}', ${r.lat}, ${r.lon}],`;
  console.log(have.has(r.code) ? `  // in the table: ${r.name}` : line);
}
console.error(rows.length ? `\nClosest: ${rows[0].name}, ${rows[0].km.toFixed(2)} km. The weather there will be this one's. The kelurahan in the address must be in the list too: ${loc.address}` : 'Nothing within 4 km: check the kecamatan codes.');
