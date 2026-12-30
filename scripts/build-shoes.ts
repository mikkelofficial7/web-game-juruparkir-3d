// The sneaker of the shoe shops (src/world/Sneaker.ts) as a glTF binary in each of its five colours:
// models/shoes/sneaker-<colour>.glb. One shoe, in metres, standing on the ground at the origin,
// its toe toward +Z and up +Y. Its parts are separate, each with a material of its own: sole,
// leather, suede, laces, collar.
//
//   npm run shoes

import { mkdirSync, writeFileSync } from 'node:fs';
import { MeshBatch, rgb } from '../src/world/MeshBatch';
import { COLLAR, LACES, LEATHER, SNEAKERS, sneaker, SOLE_COLOUR } from '../src/world/Sneaker';

const OUT = 'models/shoes';

function glb(c: number): Buffer {
  const g = new MeshBatch();
  sneaker(g, (f, s, up) => [s, up, f], c, true);
  const { pos, nor, col, idx } = g.raw();
  const suede = SNEAKERS[c].suede;
  const parts = [['sole', SOLE_COLOUR], ['leather', LEATHER], ['suede', suede], ['laces', LACES], ['collar', COLLAR]] as const;
  const linear = parts.map(([, hex]) => rgb(hex));
  /** The part a vertex's colour is (each part is drawn in its own colour: the closest wins). */
  const partOf = (v: number) => {
    let best = 0, d = Infinity;
    linear.forEach((l, k) => { const e = Math.hypot(l[0] - col[v * 3], l[1] - col[v * 3 + 1], l[2] - col[v * 3 + 2]); if (e < d) [best, d] = [k, e]; });
    return best;
  };
  // Each face goes to the part most of its corners are, with its corners copied into that part.
  const prims = parts.map(() => ({ pos: [] as number[], nor: [] as number[], idx: [] as number[], map: new Map<number, number>() }));
  for (let t = 0; t < idx.length; t += 3) {
    const vs = [idx[t], idx[t + 1], idx[t + 2]], ks = vs.map(partOf);
    const k = ks[0] === ks[1] || ks[0] === ks[2] ? ks[0] : ks[1] === ks[2] ? ks[1] : ks[0];
    const p = prims[k];
    for (const v of vs) {
      let n = p.map.get(v);
      if (n === undefined) {
        n = p.pos.length / 3;
        p.map.set(v, n);
        p.pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
        const [x, y, z] = [nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]], l = Math.hypot(x, y, z) || 1;
        p.nor.push(x / l, y / l, z / l);
      }
      p.idx.push(n);
    }
  }
  // Binary layout: for each part its positions, normals and indices, each 4-byte aligned.
  const chunks: Buffer[] = [], views: object[] = [], accessors: object[] = [], primitives: object[] = [];
  let offset = 0;
  const add = (data: Buffer, target: number) => {
    views.push({ buffer: 0, byteOffset: offset, byteLength: data.length, target });
    chunks.push(data);
    const pad = (4 - (data.length % 4)) % 4;
    if (pad) chunks.push(Buffer.alloc(pad));
    offset += data.length + pad;
    return views.length - 1;
  };
  prims.forEach((p, k) => {
    if (!p.idx.length) return;
    const n = p.pos.length / 3, min = [0, 1, 2].map((a) => Math.min(...p.pos.filter((_, i) => i % 3 === a))), max = [0, 1, 2].map((a) => Math.max(...p.pos.filter((_, i) => i % 3 === a)));
    const vp = add(Buffer.from(new Float32Array(p.pos).buffer), 34962), vn = add(Buffer.from(new Float32Array(p.nor).buffer), 34962);
    const vi = add(Buffer.from((n > 65535 ? new Uint32Array(p.idx) : new Uint16Array(p.idx)).buffer), 34963);
    accessors.push({ bufferView: vp, componentType: 5126, count: n, type: 'VEC3', min, max }, { bufferView: vn, componentType: 5126, count: n, type: 'VEC3' }, { bufferView: vi, componentType: n > 65535 ? 5125 : 5123, count: p.idx.length, type: 'SCALAR' });
    const a = accessors.length - 3;
    primitives.push({ attributes: { POSITION: a, NORMAL: a + 1 }, indices: a + 2, material: k });
  });
  const bin = Buffer.concat(chunks);
  const json = {
    asset: { version: '2.0', generator: 'build-shoes' },
    scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: `sneaker-${SNEAKERS[c].name}` }],
    meshes: [{ name: `sneaker-${SNEAKERS[c].name}`, primitives }],
    materials: parts.map(([name], k) => ({ name, pbrMetallicRoughness: { baseColorFactor: [...linear[k], 1], metallicFactor: 0, roughnessFactor: name === 'leather' || name === 'sole' ? 0.55 : 0.9 } })),
    accessors, bufferViews: views, buffers: [{ byteLength: bin.length }],
  };
  let text = Buffer.from(JSON.stringify(json));
  if (text.length % 4) text = Buffer.concat([text, Buffer.alloc(4 - (text.length % 4), 0x20)]);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + text.length + 8 + bin.length, 8);
  jh.writeUInt32LE(text.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  console.log(`  ${SNEAKERS[c].name}: ${prims.map((p, k) => `${parts[k][0]} ${p.idx.length / 3}`).join(', ')} faces`);
  return Buffer.concat([head, jh, text, bh, bin]);
}

mkdirSync(OUT, { recursive: true });
SNEAKERS.forEach((s, c) => writeFileSync(`${OUT}/sneaker-${s.name}.glb`, glb(c)));
console.log(`${SNEAKERS.length} sneakers in ${OUT}/`);
