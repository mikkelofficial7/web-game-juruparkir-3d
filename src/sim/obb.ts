// Oriented boxes on the ground plane. Heading h: forward = (sin h, cos h),
// matching Three.js rotation.y for models that face +Z.

export interface Pose {
  x: number;
  z: number;
  h: number;
}
export interface OBB extends Pose {
  hw: number; // half width (across)
  hl: number; // half length (along forward)
}

export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export function corners(b: OBB): Array<{ x: number; z: number }> {
  const s = Math.sin(b.h);
  const c = Math.cos(b.h);
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([w, l]) => ({
    x: b.x + c * w * b.hw + s * l * b.hl,
    z: b.z - s * w * b.hw + c * l * b.hl,
  }));
}

/** Coordinates of a world point in the box frame (u across, v along). */
export function toBox(b: Pose, x: number, z: number): { u: number; v: number } {
  const dx = x - b.x;
  const dz = z - b.z;
  const s = Math.sin(b.h);
  const c = Math.cos(b.h);
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

export function obbOverlap(a: OBB, b: OBB): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const reach = Math.hypot(a.hw, a.hl) + Math.hypot(b.hw, b.hl);
  if (dx * dx + dz * dz > reach * reach) return false;
  const ax = [[Math.sin(a.h), Math.cos(a.h), a.hl], [Math.cos(a.h), -Math.sin(a.h), a.hw]];
  const bx = [[Math.sin(b.h), Math.cos(b.h), b.hl], [Math.cos(b.h), -Math.sin(b.h), b.hw]];
  for (const [nx, nz] of [...ax, ...bx]) {
    const ra = Math.abs(nx * ax[0][0] + nz * ax[0][1]) * a.hl + Math.abs(nx * ax[1][0] + nz * ax[1][1]) * a.hw;
    const rb = Math.abs(nx * bx[0][0] + nz * bx[0][1]) * b.hl + Math.abs(nx * bx[1][0] + nz * bx[1][1]) * b.hw;
    if (Math.abs(dx * nx + dz * nz) > ra + rb) return false;
  }
  return true;
}

/** Push-out vector for a circle overlapping a box, or null. */
export function circleVsObb(x: number, z: number, r: number, b: OBB): { x: number; z: number } | null {
  const { u, v } = toBox(b, x, z);
  const cu = Math.max(-b.hw, Math.min(b.hw, u));
  const cv = Math.max(-b.hl, Math.min(b.hl, v));
  let du = u - cu;
  let dv = v - cv;
  let push: number;
  const d = Math.hypot(du, dv);
  if (d >= r) return null;
  if (d > 1e-5) {
    push = r - d;
    du /= d;
    dv /= d;
  } else if (b.hw - Math.abs(u) < b.hl - Math.abs(v)) {
    push = b.hw - Math.abs(u) + r;
    du = Math.sign(u) || 1;
    dv = 0;
  } else {
    push = b.hl - Math.abs(v) + r;
    du = 0;
    dv = Math.sign(v) || 1;
  }
  const s = Math.sin(b.h);
  const c = Math.cos(b.h);
  return { x: (du * c + dv * s) * push, z: (-du * s + dv * c) * push };
}
