// Draws public/citymap.webp, the board in "Pilih wilayah Jakarta", after the owner's
// reference picture: five raised, glowing cities on a tilted map table. Everything on
// it is real: borders, coast, streets, rivers, parks, the degrees along the frame and
// the scale. src/ui/CityMap.ts lays the clickable cities over it with the same view.
// Run: npm run citymap   (CHROME=<path of a Chrome or chrome-headless-shell>)
// Data © OpenStreetMap contributors, ODbL 1.0.

import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BORDERS_OF, CITIES, type CityId } from '../src/geo/Cities';
import { CityPack } from '../src/geo/CityPack';
import { CITY_DATA } from '../src/geo/CityData';
import { coastOf } from '../src/geo/Kampung';
import { Projection, RigidFrame } from '../src/geo/Projection';
import { WorldFrame } from '../src/geo/Tiles';
import { BOARD, onBoard, TINT } from '../src/ui/CityMap';

const WAYS: Array<[RegExp, number]> = [[/^(motorway|trunk)$/, 0], [/^primary$/, 1], [/^secondary$/, 2], [/^tertiary$/, 3], [/^(residential|living_street|unclassified)$/, 4]];
const lines: Record<string, number[][]> = {}, fills: Record<string, number[][]> = { park: [], water: [] };
const put = (to: string, pts: Array<{ lat: number; lon: number } | null> | undefined, least: number) => {
  const out: number[] = [];
  for (const p of pts ?? []) {
    if (!p) continue;
    const [x, y] = onBoard(p.lat, p.lon), n = out.length;
    if (!n || Math.hypot(x - out[n - 2], y - out[n - 1]) > least || p === pts![pts!.length - 1]) out.push(+x.toFixed(1), +y.toFixed(1));
  }
  if (out.length > 3) (lines[to] ??= []).push(out);
  return out;
};
const seen = new Set<number>();
for (const id of Object.keys(CITIES) as CityId[]) {
  const pack = await CityPack.read(new Blob(Array.from({ length: CITY_DATA[id].files }, (_, k) => readFileSync(`public/city/${id}.${k}.bin`))));
  for (const lat of Array.from({ length: 90 }, (_, k) => -6.4 + k * 0.004)) for (let lon = 106.66; lon < 107; lon += 0.004) {
    const t = await pack.tile({ s: lat, n: lat + 0.0039, w: lon, e: lon + 0.0039 });
    for (const e of t?.extract.elements ?? []) {
      if (e.type !== 'way' || seen.has(e.id) || !e.tags) continue;
      const kind = e.tags.highway?.replace(/_link$/, ''), k = WAYS.find(([r]) => kind && r.test(kind))?.[1];
      if (k !== undefined) put(`w${k}`, e.geometry, 0.8);
      else if (/^(river|canal)$/.test(e.tags.waterway ?? '')) put('river', e.geometry, 0.8);
      else if (e.tags.natural === 'water' || /^(park|garden)$/.test(e.tags.leisure ?? '') || /^(forest|cemetery|grass)$/.test(e.tags.landuse ?? '') || e.tags.natural === 'wood') {
        const r = put('skip', e.geometry, 0.5);
        if (r.length > 7) fills[e.tags.natural === 'water' ? 'water' : 'park'].push(r);
      } else continue;
      seen.add(e.id);
    }
  }
}
delete lines.skip;
const flat = (l: ReadonlyArray<{ lat: number; lon: number }>) => l.flatMap((p) => onBoard(p.lat, p.lon).map((v) => +v.toFixed(1)));
const wf = new WorldFrame(new Projection(-6.2, 106.83), new RigidFrame(0, 0, 1, 0));
const cut = (r: Array<{ x: number; z: number }>) => r.map((p) => wf.geo(p)).map((p) => ({ lat: Math.max(BOARD.south - 0.02, p.lat), lon: Math.max(BOARD.west - 0.03, Math.min(BOARD.east + 0.03, p.lon)) }));
const land = coastOf(wf).land.map((r) => flat(cut(r as Array<{ x: number; z: number }>)));
const cities = (Object.keys(CITIES) as CityId[]).map((id) => ({ id, tint: TINT[id], rings: BORDERS_OF[id].map(flat) }));
const grid = {
  lat: Array.from({ length: 7 }, (_, k) => -6.05 - k * 0.05).filter((v) => v > BOARD.south && v < BOARD.north).map((v) => ({ t: `${Math.abs(v).toFixed(2)}°S`, a: onBoard(v, BOARD.west), b: onBoard(v, BOARD.east) })),
  lon: Array.from({ length: 9 }, (_, k) => 106.65 + k * 0.05).filter((v) => v > BOARD.west && v < BOARD.east).map((v) => ({ t: `${v.toFixed(2)}°E`, a: onBoard(BOARD.north, v), b: onBoard(BOARD.south, v) })),
};
const corners = [[BOARD.north, BOARD.west], [BOARD.north, BOARD.east], [BOARD.south, BOARD.east], [BOARD.south, BOARD.west]].map(([a, b]) => onBoard(a, b));
const km5 = 5 / 110.69, bar = [0, 1, 2, 3, 4, 5].map((k) => onBoard(BOARD.south + 0.0135, BOARD.east - 0.0125 - km5 + (km5 * k) / 5));
const data = { w: BOARD.w, h: BOARD.h, lines, fills, land, cities, grid, corners, bar, rose: onBoard(BOARD.south + 0.052, BOARD.east - 0.036) };

/** Runs in the page. */
function draw(d: typeof data): string {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = d.w; c.height = d.h;
  const trace = (l: number[], close = false, dy = 0) => { for (let i = 0; i < l.length; i += 2) i ? g.lineTo(l[i], l[i + 1] + dy) : g.moveTo(l[i], l[i + 1] + dy); if (close) g.closePath(); };
  const path = (ls: number[][], close = false, dy = 0) => { g.beginPath(); for (const l of ls) trace(l, close, dy); };
  const quad = (p: number[][], grow = 0) => { const mx = d.w / 2, my = d.h / 2; g.beginPath(); p.forEach(([x, y], i) => { const X = x + Math.sign(x - mx) * grow, Y = y + Math.sign(y - my) * grow * 0.8; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
  const back = g.createRadialGradient(d.w / 2, d.h * 0.4, 100, d.w / 2, d.h / 2, d.w * 0.7);
  back.addColorStop(0, '#26313c'); back.addColorStop(1, '#10161e');
  g.fillStyle = back; g.fillRect(0, 0, d.w, d.h);
  // The table: its front edge, its rim, the plate.
  g.save(); g.shadowColor = '#000'; g.shadowBlur = 40; g.shadowOffsetY = 22;
  for (let k = 40; k >= 0; k -= 2) { g.save(); g.translate(0, k); quad(d.corners, 34); g.fillStyle = k > 36 ? '#46525e' : '#232d37'; g.fill(); g.restore(); g.shadowColor = 'transparent'; }
  g.restore();
  quad(d.corners, 34); g.fillStyle = '#36424e'; g.fill(); g.strokeStyle = '#5d6b78'; g.lineWidth = 1.5; g.stroke();
  quad(d.corners, 25); g.fillStyle = '#2b3641'; g.fill();
  g.save(); quad(d.corners); g.clip();
  const sea = g.createLinearGradient(0, 60, 0, 420); sea.addColorStop(0, '#2b6383'); sea.addColorStop(1, '#1d455f');
  g.fillStyle = sea; g.fillRect(0, 0, d.w, d.h);
  for (let y = 60; y < 420; y += 5) { g.beginPath(); for (let x = 0; x < d.w; x += 8) g.lineTo(x, y + Math.sin(x * 0.045 + y * 1.7) * 1.3); g.strokeStyle = `rgba(150,205,230,${y % 3 ? 0.045 : 0.085})`; g.lineWidth = 1; g.stroke(); }
  path(d.land, true);
  const ground = g.createLinearGradient(0, 100, 0, d.h); ground.addColorStop(0, '#3a4550'); ground.addColorStop(1, '#2c3843');
  g.fillStyle = ground; g.fill(); g.strokeStyle = 'rgba(170,195,210,.35)'; g.lineWidth = 1.2; g.stroke();
  g.strokeStyle = 'rgba(190,205,216,.3)'; g.lineWidth = 1.2;
  for (const l of [...d.grid.lat, ...d.grid.lon]) { g.beginPath(); g.moveTo(l.a[0], l.a[1]); g.lineTo(l.b[0], l.b[1]); g.stroke(); }
  g.restore();
  quad(d.corners); g.strokeStyle = '#a9b6c0'; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#b9c5ce'; g.font = '600 15px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const l of d.grid.lon) { g.fillText(l.t, l.a[0], l.a[1] - 13); g.fillText(l.t, l.b[0], l.b[1] + 14); }
  for (const l of d.grid.lat) for (const [p, s] of [[l.a, -1], [l.b, 1]] as const) { g.save(); g.translate(p[0] + s * 14, p[1]); g.rotate(s * (Math.PI / 2 - 0.12)); g.fillText(l.t, 0, 0); g.restore(); }

  const mix = (hex: string, k: number, a = 1) => { const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return `rgba(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)},${a})`; };
  const DEEP = 34;
  // One canvas per city, cut to its own dry ground.
  const shape = (o: (typeof d.cities)[number], paint: (g: CanvasRenderingContext2D) => void) => {
    const k = document.createElement('canvas'), q = k.getContext('2d')!; k.width = d.w; k.height = d.h;
    const cut = (ls: number[][]) => { q.beginPath(); for (const l of ls) { for (let i = 0; i < l.length; i += 2) i ? q.lineTo(l[i], l[i + 1]) : q.moveTo(l[i], l[i + 1]); q.closePath(); } q.clip(); };
    q.save(); cut(o.rings); cut(d.land); paint(q); q.restore();
    return k;
  };
  const tinted = (k: HTMLCanvasElement, colour: string) => { const o = document.createElement('canvas'), q = o.getContext('2d')!; o.width = d.w; o.height = d.h; q.drawImage(k, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = colour; q.fillRect(0, 0, d.w, d.h); return o; };
  const solids = d.cities.map((o) => ({ o, k: shape(o, (q) => { q.fillStyle = '#fff'; q.fillRect(0, 0, d.w, d.h); }) }));
  g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 36; g.shadowOffsetY = 40; for (const s of solids) g.drawImage(tinted(s.k, '#000'), 0, 10); g.restore();
  // The raised edge: a bright line at the foot, dark sides.
  for (const { o, k } of solids) { const foot = tinted(k, mix(o.tint, 0.15)), side = tinted(k, mix(o.tint, -0.72)), low = tinted(k, mix(o.tint, -0.5)); g.save(); g.shadowColor = o.tint; g.shadowBlur = 14; g.drawImage(foot, 0, DEEP); g.restore(); for (let y = DEEP - 4; y > 0; y--) g.drawImage(y > DEEP * 0.6 ? low : side, 0, y); }
  for (const { o } of solids) {
    const top = shape(o, (q) => {
      const go = (ls: number[][] | undefined, colour: string, w: number) => { q.beginPath(); for (const l of ls ?? []) for (let i = 0; i < l.length; i += 2) i ? q.lineTo(l[i], l[i + 1]) : q.moveTo(l[i], l[i + 1]); q.strokeStyle = colour; q.lineWidth = w; q.lineJoin = q.lineCap = 'round'; q.stroke(); };
      const fill = (ls: number[][], colour: string) => { q.beginPath(); for (const l of ls) { for (let i = 0; i < l.length; i += 2) i ? q.lineTo(l[i], l[i + 1]) : q.moveTo(l[i], l[i + 1]); q.closePath(); } q.fillStyle = colour; q.fill('nonzero'); };
      q.fillStyle = mix(o.tint, -0.22); q.fillRect(0, 0, d.w, d.h);
      fill(d.fills.park, 'rgba(58,110,44,.5)');
      go(d.lines.w4, mix(o.tint, 0.45, 0.33), 0.6);
      fill(d.fills.water, 'rgba(36,82,112,.75)');
      go(d.lines.river, '#2d5f80', 2);
      go(d.lines.w3, mix(o.tint, 0.5, 0.6), 1.1);
      go(d.lines.w2, mix(o.tint, 0.58, 0.85), 1.7);
      go(d.lines.w1, 'rgba(10,14,18,.35)', 4.2); go(d.lines.w1, mix(o.tint, 0.66), 2.6);
      go(d.lines.w0, 'rgba(10,14,18,.4)', 6); go(d.lines.w0, mix(o.tint, 0.78), 3.8);
      const light = q.createLinearGradient(0, 0, d.w, d.h); light.addColorStop(0, 'rgba(255,255,255,.1)'); light.addColorStop(1, 'rgba(0,0,0,.16)'); q.fillStyle = light; q.fillRect(0, 0, d.w, d.h);
    });
    g.drawImage(top, 0, 0);
  }
  // The glowing rim of each city, along its border and its shore.
  for (const { o } of solids) {
    const rim = shape(o, (q) => { q.lineJoin = 'round'; for (const [w, a] of [[16, 0.16], [9, 0.28], [4.4, 1]]) for (const ls of [o.rings, d.land]) { q.beginPath(); for (const l of ls) { for (let i = 0; i < l.length; i += 2) i ? q.lineTo(l[i], l[i + 1]) : q.moveTo(l[i], l[i + 1]); q.closePath(); } q.strokeStyle = mix(o.tint, 0.45, a); q.lineWidth = w; q.stroke(); } });
    g.save(); g.shadowColor = o.tint; g.shadowBlur = 16; g.drawImage(rim, 0, 0); g.restore();
  }
  // Compass rose and a true scale.
  const [rx, ry] = d.rose, GOLD = '#d9cba8';
  g.save(); g.translate(rx, ry); g.scale(1, 0.92); g.strokeStyle = GOLD; g.fillStyle = GOLD;
  for (const [r, w] of [[72, 2.5], [62, 1.2]]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = w; g.stroke(); }
  for (const [n, r, w] of [[8, 78, 7], [4, 92, 12]]) for (let k = 0; k < n; k++) for (const s of [1, -1]) { g.save(); g.rotate((k / n) * Math.PI * 2 + (n === 8 ? Math.PI / 8 : 0)); if (n === 8) g.scale(0.72, 0.72); g.beginPath(); g.moveTo(0, -r); g.lineTo(s * w, -w); g.lineTo(0, 0); g.closePath(); g.fillStyle = s > 0 ? GOLD : '#6d6754'; g.fill(); g.restore(); }
  g.fillStyle = GOLD; g.font = '700 25px "Helvetica Neue", Arial, sans-serif';
  for (const [t, x, y] of [['N', 0, -110], ['S', 0, 112], ['E', 112, 0], ['W', -112, 0]] as const) g.fillText(t, x, y);
  g.restore();
  d.bar.slice(1).forEach(([x, y], i) => { g.fillStyle = i % 2 ? '#3b4650' : GOLD; g.fillRect(d.bar[i][0], y - 9, x - d.bar[i][0], 9); });
  g.strokeStyle = GOLD; g.lineWidth = 1.5; g.strokeRect(d.bar[0][0], d.bar[0][1] - 9, d.bar[5][0] - d.bar[0][0], 9);
  g.fillStyle = '#d5dce1'; g.font = '600 16px "Helvetica Neue", Arial, sans-serif';
  g.fillText('0', d.bar[0][0], d.bar[0][1] + 13); g.fillText('5 km', d.bar[5][0], d.bar[5][1] + 13);
  return c.toDataURL('image/webp', 0.86);
}

const chrome = process.env.CHROME;
if (!chrome) throw new Error('CHROME=<path of a Chrome or chrome-headless-shell> npm run citymap');
const dir = mkdtempSync(join(tmpdir(), 'citymap-')), port = 9333;
const page = `data:text/html,<title>citymap</title>`;
const p = spawn(chrome, ['--headless', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, page], { stdio: 'ignore' });
try {
  let tab: { type: string; webSocketDebuggerUrl: string } | undefined;
  for (let i = 0; i < 60 && !tab; i++) {
    await new Promise((r) => setTimeout(r, 250));
    tab = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t: { type: string }) => t.type === 'page'), () => undefined);
  }
  const ws = new WebSocket(tab!.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const url = await new Promise<string>((done, fail) => {
    ws.onmessage = (e) => { const r = JSON.parse(e.data as string).result; r?.result?.value ? done(r.result.value) : fail(new Error(JSON.stringify(r).slice(0, 600))); };
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(${draw})(${JSON.stringify(data)})`, returnByValue: true } }));
  });
  const out = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  writeFileSync('public/citymap.webp', out);
  console.log('public/citymap.webp', out.length, 'bytes');
  ws.close();
} finally {
  p.kill();
  await new Promise((r) => setTimeout(r, 500));
  rmSync(dir, { recursive: true, force: true });
}
