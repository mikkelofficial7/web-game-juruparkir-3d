// Damaged versions of the vehicle models: the same parts with an end pushed in.
// Every part of a model goes through the same crease, so lamps, plates and
// trim stay on the metal they are fixed to.

import * as THREE from 'three';
import type { VehicleDef } from '../game/Fleet';
import type { VehicleParts } from './VehicleFactory';

type V3 = [number, number, number];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Where a point of the undamaged model ends up; levels 0 whole, 1 dented, 2 crushed. */
export function crease(d: VehicleDef, nose: number, front: number, rear: number): (x: number, y: number, z: number) => V3 {
  const hl = d.length / 2, hw = d.width / 2;
  // The same model always creases the same way, nearer one corner.
  const seed = [...d.label].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7), off = (seed % 2 ? 1 : -1) * 0.4;
  const ends = ([[1, front, nose], [-1, rear, Math.min(0.75, d.rearOverhang + 0.1)]] as const).filter(([, level]) => level > 0).map(([e, level, room]) => {
    const deep = Math.max(0.45, Math.min(1, room));
    return { e, deep, push: Math.min(level > 1 ? 0.42 : 0.27, deep * (level > 1 ? 0.46 : 0.34)), level };
  });
  return (x, y, z) => {
    let ny = y, nz = z, nx = x;
    for (const { e, deep, push, level } of ends) {
      const t = 1 - clamp01((hl - e * z) / deep);
      if (t <= 0) continue;
      const u = x / hw;
      const across = 0.5 + 0.5 * Math.exp(-(((u - off * e) / 0.55) ** 2));
      const high = 0.55 + 0.45 * Math.exp(-(((y - 0.65) / 0.45) ** 2));
      const fold = 0.022 * level * Math.sin(x * 11 + y * 8 + seed) * Math.sin(y * 13 - x * 5 + seed * 0.7);
      nz -= e * t ** 1.4 * (push * across * high + fold);
      // Pushed together, the sheet above buckles up and the flanks spread a little.
      ny += push * 0.42 * across * Math.sin(Math.PI * t) * clamp01((y - 0.55) / 0.4) + fold * 0.5 * t;
      nx += u * push * 0.12 * Math.sin(Math.PI * t);
    }
    return [nx, ny, nz];
  };
}

/**
 * Cut the faces in the crumpled ends into small ones. Panels are coarse and
 * the trim on them fine: bent as they are, one would stand through the other.
 */
function refine(g: THREE.BufferGeometry, from: number, to: number, most = 0.13): THREE.BufferGeometry {
  const names = Object.keys(g.attributes);
  const data = names.map((k) => Array.from(g.attributes[k].array as ArrayLike<number>)), size = names.map((k) => g.attributes[k].itemSize);
  const P = data[names.indexOf('position')];
  let idx = Array.from(g.index!.array), n = P.length / 3;
  for (let pass = 0; pass < 4; pass++) {
    const cut = new Map<number, number>(), next: number[] = [];
    // The same edge is always cut in the same place, whichever face asks.
    const mid = (a: number, b: number): number => {
      const [i, j] = a < b ? [a, b] : [b, a], za = P[i * 3 + 2], zb = P[j * 3 + 2];
      if (za < from || zb < from || za > to || zb > to) {
        if (Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], za - zb) <= most) return -1;
        const key = i * 262144 + j;
        let m = cut.get(key);
        if (m === undefined) {
          cut.set(key, (m = n++));
          data.forEach((d, k) => { for (let q = 0; q < size[k]; q++) d.push(names[k] === 'color' ? d[i * size[k] + q] : (d[i * size[k] + q] + d[j * size[k] + q]) / 2); });
        }
        return m;
      }
      return -1;
    };
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      const cuts = +(ab >= 0) + +(bc >= 0) + +(ca >= 0);
      if (!cuts) next.push(a, b, c);
      else if (cuts === 3) next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else {
        // Turn it so that the first edge is cut and, with two cuts, the last is not.
        const [p, q, r, pq, qr] = ab >= 0 && ca < 0 ? [a, b, c, ab, bc] : bc >= 0 && ab < 0 ? [b, c, a, bc, ca] : [c, a, b, ca, ab];
        if (qr >= 0) next.push(p, pq, r, pq, q, qr, pq, qr, r);
        else next.push(p, pq, r, pq, q, r);
      }
    }
    if (next.length === idx.length) break;
    idx = next;
  }
  const out = new THREE.BufferGeometry();
  names.forEach((k, i) => {
    const a = g.attributes[k] as THREE.BufferAttribute, A = a.array.constructor as new (x: number[]) => THREE.TypedArray;
    // Half floats keep their own class: three.js reads their values through it.
    const C = a.constructor as new (x: THREE.TypedArray, s: number, norm: boolean) => THREE.BufferAttribute;
    out.setAttribute(k, k === 'color' ? new C(new A(data[i]), size[i], a.normalized) : new THREE.BufferAttribute(new A(data[i]), size[i], a.normalized));
  });
  out.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  return out;
}

function bend(out: THREE.BufferGeometry, at: ReturnType<typeof crease>, lift: number): THREE.BufferGeometry {
  const p = out.getAttribute('position') as THREE.BufferAttribute, n = out.getAttribute('normal') as THREE.BufferAttribute;
  const N = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), E = 0.004;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = at(x, y, z);
    if (q[0] === x && q[1] === y && q[2] === z) continue;
    p.setXYZ(i, ...q);
    // The normal of the bent surface, from two steps along the old one.
    N.set(n.getX(i), n.getY(i), n.getZ(i));
    if (N.lengthSq() < 0.1) continue;
    a.set(Math.abs(N.y) > 0.9 ? 1 : 0, Math.abs(N.y) > 0.9 ? 0 : 1, 0).cross(N).normalize();
    b.crossVectors(N, a);
    const s = at(x + a.x * E, y + a.y * E, z + a.z * E), t = at(x + b.x * E, y + b.y * E, z + b.z * E);
    a.set(s[0] - q[0], s[1] - q[1], s[2] - q[2]);
    b.set(t[0] - q[0], t[1] - q[1], t[2] - q[2]);
    a.cross(b).normalize();
    n.setXYZ(i, a.x, a.y, a.z);
    // What lies on the panels is lifted a little, clear of their flat facets.
    const k = Math.min(lift, Math.hypot(q[0] - x, q[1] - y, q[2] - z) * 0.2);
    if (k) p.setXYZ(i, q[0] + a.x * k, q[1] + a.y * k, q[2] + a.z * k);
  }
  out.computeBoundingSphere();
  return out;
}

export function dentedParts(p: VehicleParts, d: VehicleDef, front: number, rear: number): VehicleParts {
  const at = crease(d, p.nose ?? 0.5, front, rear), hl = d.length / 2, room = Math.max(0.45, Math.min(1, p.nose ?? 0.5));
  const g = (x: THREE.BufferGeometry, lift = 0.016) => bend(refine(x, rear ? -hl + Math.max(0.45, Math.min(0.75, d.rearOverhang + 0.1)) : -Infinity, front ? hl - room : Infinity), at, lift);
  return {
    ...p,
    paint: g(p.paint, 0), trim: g(p.trim), glass: p.glass && g(p.glass, 0.018), decals: g(p.decals, 0.024), tail: g(p.tail, 0.02), lamp: g(p.lamp, 0.02),
    // The plates stay flat: on the furthest point of what is behind them.
    plates: p.plates.map((q) => {
      const s = q.front ? 1 : -1, all = [-0.5, -0.25, 0, 0.25, 0.5].flatMap((u) => [-0.25, 0, 0.25].map((v) => at(u * q.w, q.y + v * q.w, q.z)));
      return { ...q, y: at(0, q.y, q.z)[1], z: s * Math.max(...all.map((a) => s * a[2])) + s * 0.024 };
    }),
    engine: p.engine && at(...p.engine),
  };
}
