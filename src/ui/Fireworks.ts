// Fireworks over the main menu's cover: rockets, round bursts seen in depth,
// glowing sparks that trail, fall and crackle, the flash on the sky and the
// reflection on the wet ground.

const TINTS: ReadonlyArray<readonly [number, number, number]> = [[255, 196, 90], [255, 84, 70], [90, 190, 255], [180, 130, 255], [120, 255, 150], [255, 240, 215], [255, 120, 190]];
const G = 0.085;

interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; tint: number; gold: boolean }

export function fireworks(box: HTMLElement): { stop: () => void } {
  const canvas = document.createElement('canvas');
  box.append(canvas);
  const c = canvas.getContext('2d')!;
  // A spark is a small ball of light, not a line: white in the middle, its colour round it.
  const dots = TINTS.map(([r, g, b]) => {
    const el = document.createElement('canvas');
    el.width = el.height = 64;
    const d = el.getContext('2d')!;
    const f = d.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, 'rgba(255,255,255,1)');
    f.addColorStop(0.12, `rgba(${(r + 255) >> 1},${(g + 255) >> 1},${(b + 255) >> 1},0.95)`);
    f.addColorStop(0.3, `rgba(${r},${g},${b},0.35)`);
    f.addColorStop(1, `rgba(${r},${g},${b},0)`);
    d.fillStyle = f;
    d.fillRect(0, 0, 64, 64);
    return el;
  });
  let on = true, next = 0.2, last = 0;
  let sparks: Spark[] = [];
  let rockets: Array<{ x: number; y: number; vx: number; vy: number; tint: number }> = [];
  let flashes: Array<{ x: number; y: number; age: number; tint: number }> = [];

  // Lengths are shares of the screen's height, so it looks the same on a phone.
  const burst = (x: number, y: number, tint: number) => {
    const willow = Math.random() < 0.3, ring = !willow && Math.random() < 0.25;
    const n = ring ? 60 : 130, v = (willow ? 0.3 : 0.42) * (0.8 + Math.random() * 0.5);
    const core = Math.floor(Math.random() * TINTS.length), tilt = Math.random() * 1.2 - 0.6;
    for (let i = 0; i < n; i++) {
      // Even over a ball (or round a tilted ring).
      const a = i * 2.39996, h = ring ? 0 : 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - h * h);
      let [dx, dy, dz] = [Math.cos(a) * r, h, Math.sin(a) * r];
      if (ring) [dy, dz] = [dz * Math.sin(tilt), dz * Math.cos(tilt)];
      const inner = !ring && !willow && i % 4 === 0, k = v * (inner ? 0.5 : 1) * (0.93 + Math.random() * 0.14);
      sparks.push({ x, y, z: 0, vx: dx * k, vy: dy * k, vz: dz * k, age: 0, life: (willow ? 2.3 : 1.45) * (0.8 + Math.random() * 0.4), tint: willow ? 0 : inner ? core : tint, gold: willow });
    }
    flashes.push({ x, y, age: 0, tint: willow ? 0 : tint });
  };

  const frame = (now: number) => {
    if (!on) return;
    if (!canvas.offsetWidth || document.hidden) {
      last = 0;
      setTimeout(() => requestAnimationFrame(frame), 400);
      return;
    }
    requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    const k = Math.min(devicePixelRatio, 1.5), w = Math.round(canvas.offsetWidth * k), h = Math.round(canvas.offsetHeight * k);
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const wide = w / h;
    next -= dt;
    if (next <= 0) {
      next = Math.random() < 0.25 ? 0.18 : 0.7 + Math.random() * 1.1;
      // Mostly over the open sky on the right.
      const x = wide * (Math.random() < 0.72 ? 0.6 + Math.random() * 0.36 : 0.1 + Math.random() * 0.45);
      rockets.push({ x, y: 0.8, vx: (Math.random() - 0.5) * 0.05, vy: -0.88 - Math.random() * 0.14, tint: Math.floor(Math.random() * TINTS.length) });
    }
    // What was drawn before fades slowly: that leaves the trails.
    c.globalCompositeOperation = 'destination-out';
    c.globalAlpha = 1 - Math.exp(-7.5 * dt);
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    const dot = (x: number, y: number, size: number, tint: number, alpha: number) => {
      if (alpha <= 0.01) return;
      c.globalAlpha = Math.min(1, alpha);
      c.drawImage(dots[tint], (x - size) * h, (y - size) * h, size * 2 * h, size * 2 * h);
      // On the wet ground: upside down, squeezed, faint.
      const ry = 0.8 + (0.8 - y) * 0.28;
      c.globalAlpha = Math.min(1, alpha) * 0.1;
      c.drawImage(dots[tint], (x - size * 1.2) * h, (ry - size * 2.4) * h, size * 2.4 * h, size * 4.8 * h);
    };
    flashes = flashes.filter((f) => {
      f.age += dt;
      const a = Math.exp(-f.age * 6);
      c.globalAlpha = 0.2 * a;
      c.drawImage(dots[f.tint], (f.x - 0.75) * h, (f.y - 0.75) * h, 1.5 * h, 1.5 * h);
      return a > 0.03;
    });
    rockets = rockets.filter((r) => {
      r.vy += 0.62 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      dot(r.x + (Math.random() - 0.5) * 0.003, r.y, 0.011, 0, 0.9);
      if (r.vy < -0.16) return true;
      burst(r.x, r.y, r.tint);
      return false;
    });
    sparks = sparks.filter((s) => {
      s.age += dt;
      const drag = Math.exp(-(s.gold ? 1.5 : 2) * dt);
      s.vx *= drag;
      s.vy = s.vy * drag + G * (s.gold ? 1.3 : 1) * dt;
      s.vz *= drag;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const left = 1 - s.age / s.life;
      if (left <= 0) return false;
      // Nearer sparks are larger and brighter; at the end they crackle.
      const near = 1 + s.z * 2.2;
      const crackle = left < 0.4 ? 0.35 + Math.random() * 0.9 : 1;
      dot(s.x, s.y, 0.0105 * near * (0.55 + 0.45 * left), s.tint, left ** 0.7 * near * crackle * 0.8);
      return true;
    });
  };
  requestAnimationFrame(frame);
  return { stop: () => {
    on = false;
    canvas.remove();
  } };
}
