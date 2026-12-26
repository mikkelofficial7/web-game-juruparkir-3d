// The back print of the FDR shirt ("Forum Dua Ribu", our own made-up club):
// arched red letters edged in gold over a roaring tiger. All drawn here; it
// must never copy the emblem, name or branch of a real organisation.

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

const GOLD = '#f0b93a', RED = '#d8231d', INK = '#120d0c', FUR = '#e59a35', PALE = '#f7e3bd', WHITE = '#f6f3ea';

export function fdrPrint(c: Ctx, S: number): void {
  c.save();
  c.scale(S / 512, S / 512);
  c.lineJoin = c.lineCap = 'round';
  // Red sun with darker rays behind the tiger.
  c.fillStyle = RED;
  c.beginPath();
  c.arc(256, 262, 98, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#8f1513';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    c.beginPath();
    c.moveTo(256, 262);
    c.arc(256, 262, 98, a, a + 0.15);
    c.fill();
  }
  tiger(c);
  arched(c, 'FDR', 14, 126, 62);
  // Club name on an arc above the head.
  c.fillStyle = WHITE;
  c.font = '700 27px Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const name = 'FORUM DUA RIBU';
  for (let i = 0; i < name.length; i++) {
    const a = (i / (name.length - 1) - 0.5) * 2.15;
    c.save();
    c.translate(256 + Math.sin(a) * 124, 266 - Math.cos(a) * 124);
    c.rotate(a);
    c.fillText(name[i], 0, 0);
    c.restore();
  }
  const line = (t: string, y: number, font: string, fill: string, edge: string, w: number) => {
    c.font = font;
    c.lineWidth = w;
    c.strokeStyle = edge;
    c.strokeText(t, 256, y);
    c.fillStyle = fill;
    c.fillText(t, 256, y);
  };
  line('HARIMAU PARKIR', 428, '900 30px Arial', WHITE, INK, 7);
  line('JAGA LAHAN', 474, '900 54px Arial', RED, GOLD, 8);
  c.restore();
}

/** Block letters with a flat top and a bottom edge that arches up in the middle. */
function arched(c: Ctx, text: string, top: number, side: number, middle: number): void {
  const t = document.createElement('canvas');
  t.width = 440;
  t.height = 160;
  const g = t.getContext('2d')!;
  g.font = '900 178px Arial';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.strokeStyle = GOLD;
  g.lineWidth = 16;
  g.strokeText(text, 220, 144, 416);
  g.fillStyle = RED;
  g.fillText(text, 220, 144, 416);
  for (let x = 0; x < 440; x += 2) {
    const u = (x / 440) * 2 - 1;
    c.drawImage(t, x, 0, 2, 160, 36 + x, top, 2.6, middle + (side - middle) * u * u + 8);
  }
}

function tiger(c: Ctx): void {
  const shape = (pts: Pt[], fill: string, edge = INK, w = 5) => {
    c.beginPath();
    pts.forEach(([x, y], i) => {
      const [nx, ny] = pts[(i + 1) % pts.length];
      if (!i) {
        const [lx, ly] = pts[pts.length - 1];
        c.moveTo((lx + x) / 2, (ly + y) / 2);
      }
      c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    });
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (w) {
      c.lineWidth = w;
      c.strokeStyle = edge;
      c.stroke();
    }
  };
  const both = (f: (m: (p: Pt) => Pt) => void) => {
    f((p) => p);
    f(([x, y]) => [512 - x, y]);
  };
  const stripe = (a: Pt, b: Pt, d: Pt, w: number) => {
    // A tapering stroke: thick at the start, a point at the end.
    c.beginPath();
    c.moveTo(a[0] - w / 2, a[1] - w / 2);
    c.quadraticCurveTo(b[0], b[1], d[0], d[1]);
    c.quadraticCurveTo(b[0] + w * 0.6, b[1] + w * 0.8, a[0] + w / 2, a[1] + w / 2);
    c.closePath();
    c.fillStyle = INK;
    c.fill();
  };
  // Shoulders and forelegs, reaching out and down on both sides.
  both((m) => {
    shape(([[250, 292], [196, 280], [152, 318], [112, 356], [88, 392], [104, 412], [146, 408], [172, 380], [214, 392], [256, 400]] as Pt[]).map(m), FUR);
    for (const [a, b, d] of [[[178, 296], [186, 322], [212, 332]], [[152, 322], [162, 344], [190, 352]], [[128, 348], [140, 366], [166, 368]], [[206, 290], [216, 312], [236, 318]]] as Array<[Pt, Pt, Pt]>) stripe(m(a), m(b), m(d), 11);
    // Paw and claws.
    shape(([[84, 384], [118, 374], [146, 390], [142, 414], [108, 422], [78, 410]] as Pt[]).map(m), FUR);
    for (const x of [84, 100, 117, 134]) {
      const [p, q, r] = ([[x - 5, 408], [x + 6, 408], [x - 4, 430]] as Pt[]).map(m);
      c.beginPath();
      c.moveTo(...p);
      c.lineTo(...q);
      c.lineTo(...r);
      c.closePath();
      c.fillStyle = WHITE;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
    }
  });
  shape([[206, 350], [256, 338], [306, 350], [300, 404], [256, 414], [212, 404]], PALE, INK, 0);
  // Ears, head, ruff.
  both((m) => {
    shape(([[186, 214], [180, 176], [206, 172], [230, 196]] as Pt[]).map(m), FUR);
    shape(([[194, 206], [192, 186], [206, 184], [218, 198]] as Pt[]).map(m), INK, INK, 0);
  });
  shape([[256, 176], [212, 184], [178, 218], [168, 262], [160, 300], [188, 320], [206, 352], [256, 372], [306, 352], [324, 320], [352, 300], [344, 262], [334, 218], [300, 184]], FUR);
  both((m) => {
    shape(([[172, 286], [196, 292], [212, 330], [196, 326], [176, 310]] as Pt[]).map(m), PALE, INK, 0); // cheek ruff
    for (const [a, b, d] of [[[172, 254], [188, 250], [206, 262]], [[168, 276], [186, 272], [204, 282]], [[182, 226], [198, 228], [210, 240]], [[176, 302], [192, 298], [206, 304]], [[222, 186], [226, 200], [240, 208]]] as Array<[Pt, Pt, Pt]>) stripe(m(a), m(b), m(d), 10);
    // Brow, eye.
    shape(([[202, 238], [224, 232], [246, 252], [238, 264], [212, 258]] as Pt[]).map(m), PALE, INK, 0);
    shape(([[206, 244], [226, 242], [244, 258], [224, 262]] as Pt[]).map(m), '#ffe14a', INK, 4);
    c.fillStyle = INK;
    c.beginPath();
    c.arc(...m([228, 253]), 4.2, 0, Math.PI * 2);
    c.fill();
    stripe(m([198, 236]), m([222, 226]), m([250, 250]), 9);
  });
  for (const [y, w] of [[188, 13], [204, 18], [220, 12]]) stripe([256 - w, y], [256, y + 9], [256 + w, y], 7);
  // Muzzle and open jaws.
  shape([[236, 252], [276, 252], [288, 276], [314, 290], [306, 314], [256, 306], [206, 314], [198, 290], [224, 276]], PALE);
  shape([[238, 266], [274, 266], [268, 280], [256, 288], [244, 280]], '#7d2a22', INK, 3);
  shape([[210, 306], [256, 296], [302, 306], [298, 344], [278, 364], [234, 364], [214, 344]], '#5a0d10');
  shape([[234, 342], [256, 334], [278, 342], [272, 360], [240, 360]], '#e0525a', INK, 0);
  both((m) => {
    for (const t of [[[214, 304], [234, 302], [226, 336]], [[226, 360], [242, 360], [231, 334]], [[238, 303], [247, 302], [243, 313]], [[248, 302], [256, 302], [252, 311]]] as Pt[][]) {
      const q = t.map(m);
      c.beginPath();
      q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fillStyle = WHITE;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
    }
    c.strokeStyle = WHITE;
    c.lineWidth = 2;
    for (const k of [0, 1, 2]) {
      c.beginPath();
      c.moveTo(...m([206, 292 + k * 7]));
      c.quadraticCurveTo(...m([176, 290 + k * 10]), ...m([146, 280 + k * 18]));
      c.stroke();
    }
  });
}

export type PatchKind = 'dushubR' | 'dushubL' | 'satpum' | 'satpumBadge';

/**
 * Embroidered patches of the uniform shirts, on a 256 x 324 cloth (transparent
 * round the edges). Words and emblems are the game's own.
 */
export function patchArt(c: Ctx, kind: PatchKind): void {
  c.lineJoin = c.lineCap = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const shield = (top: number, half: number, bottom: number) => {
    const mid = top + (bottom - top) * 0.6;
    c.beginPath();
    c.moveTo(128 - half, top + 8);
    c.quadraticCurveTo(128, top - 8, 128 + half, top + 8);
    c.lineTo(128 + half, mid);
    c.quadraticCurveTo(128 + half * 0.8, bottom - 22, 128, bottom);
    c.quadraticCurveTo(128 - half * 0.8, bottom - 22, 128 - half, mid);
    c.closePath();
  };
  const paint = (fill: string, edge: string, w: number) => {
    c.lineWidth = w;
    c.strokeStyle = edge;
    c.stroke();
    c.fillStyle = fill;
    c.fill();
  };
  const text = (t: string, y: number, px: number, fill: string, max = 190) => {
    c.font = `900 ${px}px Arial`;
    c.fillStyle = fill;
    c.fillText(t, 128, y, max);
  };
  /** Curved tab over the shield. */
  const tab = (t: string, fill: string, edge: string, ink: string) => {
    const a = 0.46, r = 250, cy = 300;
    c.beginPath();
    c.arc(128, cy, r + 24, -Math.PI / 2 - a, -Math.PI / 2 + a);
    c.arc(128, cy, r - 24, -Math.PI / 2 + a, -Math.PI / 2 - a, true);
    c.closePath();
    paint(fill, edge, 9);
    c.fillStyle = ink;
    c.font = `900 ${t.length > 10 ? 25 : 33}px Arial`;
    const w = [...t].map((ch) => c.measureText(ch).width + 1);
    const total = w.reduce((s, x) => s + x, 0);
    const fit = Math.min(1, (a * 2 * r - 20) / total);
    let at = (-total * fit) / 2;
    [...t].forEach((ch, i) => {
      const th = (at + (w[i] * fit) / 2) / r;
      at += w[i] * fit;
      c.save();
      c.translate(128 + Math.sin(th) * r, cy - Math.cos(th) * r);
      c.rotate(th);
      c.scale(fit, 1);
      c.fillText(ch, 0, 0);
      c.restore();
    });
  };
  const disc = (y: number, r: number, fill: string, edge: string, w = 6) => {
    c.beginPath();
    c.arc(128, y, r, 0, Math.PI * 2);
    paint(fill, edge, w);
  };
  if (kind === 'dushubR') {
    tab('DINAS BERHUBUNGAN', '#1d2c66', GOLD, GOLD);
    shield(104, 92, 314);
    paint('#8796a3', '#1b2138', 9);
    c.fillStyle = WHITE;
    c.fillRect(44, 116, 168, 32);
    text('PARKIR RAPI', 133, 25, '#1b2138', 158);
    disc(216, 56, '#1d3f8f', GOLD);
    text('P', 220, 88, GOLD);
  } else if (kind === 'dushubL') {
    tab('KOTA JUKIR', '#17181c', GOLD, GOLD);
    shield(104, 92, 314);
    paint('#1c4f9c', GOLD, 10);
    c.save();
    shield(104, 92, 314);
    c.clip();
    c.fillStyle = WHITE;
    c.fillRect(30, 90, 200, 56);
    c.fillStyle = '#2d8a4a';
    c.fillRect(30, 256, 200, 70);
    c.restore();
    text('DUA RIBU', 128, 31, '#c9211e', 160);
    // A traffic cone.
    c.beginPath();
    c.moveTo(119, 164);
    c.lineTo(137, 164);
    c.lineTo(164, 256);
    c.lineTo(92, 256);
    c.closePath();
    paint('#f26a16', '#17181c', 4);
    c.fillStyle = WHITE;
    c.beginPath();
    c.moveTo(111, 192);
    c.lineTo(145, 192);
    c.lineTo(152, 216);
    c.lineTo(104, 216);
    c.fill();
    c.fillStyle = '#17181c';
    c.fillRect(80, 254, 96, 12);
  } else if (kind === 'satpum') {
    tab('POS JAGA', '#17120f', '#b3201f', GOLD);
    shield(104, 92, 314);
    paint('#17120f', '#b3201f', 11);
    text('DUA RIBU', 134, 30, GOLD, 158);
    disc(214, 54, '#2b7f6d', GOLD, 9);
    // A whistle.
    c.fillStyle = WHITE;
    c.beginPath();
    c.arc(114, 222, 25, 0, Math.PI * 2);
    c.fill();
    c.fillRect(112, 197, 56, 22);
    c.fillStyle = '#17120f';
    c.beginPath();
    c.arc(114, 222, 9, 0, Math.PI * 2);
    c.fill();
  } else {
    shield(20, 112, 312);
    paint('#eab02a', '#17120f', 10);
    text('JAGA', 100, 66, '#17120f', 180);
    text('AMAN', 176, 66, '#17120f', 170);
    c.fillStyle = '#17120f';
    c.fillRect(62, 134, 132, 7);
  }
}

/**
 * GRID JAYA ("Gerakan Rapi Isi Deretan", our own made-up club): a gold-winged
 * bird with a shield of parking bays, over two crossed lightsticks. Drawn on a
 * square of side `S`; not the emblem or name of a real organisation.
 */
export function gridPrint(c: Ctx, S: number): void {
  c.save();
  c.scale(S / 512, S / 512);
  c.lineJoin = c.lineCap = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const feather = (x: number, y: number, a: number, len: number, w: number, fill: string | CanvasGradient) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -w * 0.3);
    c.bezierCurveTo(len * 0.4, -w * 0.75, len * 0.8, -w * 0.6, len, 0);
    c.bezierCurveTo(len * 0.8, w * 0.45, len * 0.4, w * 0.6, 0, w * 0.3);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#3a2408';
    c.stroke();
    c.beginPath();
    c.moveTo(len * 0.12, 0);
    c.lineTo(len * 0.88, 0);
    c.lineWidth = 1.6;
    c.stroke();
    c.restore();
  };
  // Crossed lightsticks behind the tail.
  for (const s of [-1, 1]) {
    c.save();
    c.translate(256, 372);
    c.rotate(s * 1.12);
    c.fillStyle = '#23272e';
    c.strokeStyle = '#8b939e';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-9, 20, 18, 44, 6);
    c.fill();
    c.stroke();
    c.fillStyle = '#ff6a26';
    c.strokeStyle = '#ffd0a0';
    c.beginPath();
    c.roundRect(-11, -128, 22, 150, 11);
    c.fill();
    c.stroke();
    c.restore();
  }
  for (const s of [-1, 1]) {
    c.save();
    c.translate(256, 0);
    c.scale(s, 1);
    const gold = c.createLinearGradient(0, 0, 230, 0);
    gold.addColorStop(0, '#a8711c');
    gold.addColorStop(0.55, '#e9b83c');
    gold.addColorStop(1, '#fbe59a');
    for (let i = 0; i < 9; i++) {
      const k = i / 8;
      feather(34 + 26 * (1 - k), 218 + k * 58, -0.8 + k * 1.2, 218 - k * k * 96, 34, gold);
    }
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      feather(26 + 14 * (1 - k), 222 + k * 50, -0.76 + k * 1.1, 112 - k * 26, 28, i % 2 ? '#c4201d' : '#df3129');
    }
    c.restore();
  }
  for (const a of [-0.62, 0.62, -0.32, 0.32, 0]) feather(256, 316, Math.PI / 2 + a, 104 - Math.abs(a) * 26, 34, a ? '#c4201d' : '#e9b83c');
  // Body, then the head in profile.
  c.beginPath();
  c.moveTo(222, 178);
  c.bezierCurveTo(186, 230, 200, 318, 256, 350);
  c.bezierCurveTo(312, 318, 326, 230, 290, 178);
  c.closePath();
  c.fillStyle = '#c4201d';
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = '#3a2408';
  c.stroke();
  c.beginPath();
  c.moveTo(216, 206);
  c.bezierCurveTo(222, 168, 212, 132, 242, 114);
  c.bezierCurveTo(266, 100, 292, 108, 300, 126);
  c.bezierCurveTo(322, 126, 334, 140, 328, 158); // hooked beak
  c.bezierCurveTo(318, 148, 306, 150, 294, 152);
  c.bezierCurveTo(284, 170, 292, 188, 298, 206);
  c.quadraticCurveTo(256, 226, 216, 206);
  c.closePath();
  c.fillStyle = '#e9b83c';
  c.fill();
  c.stroke();
  c.fillStyle = INK;
  c.beginPath();
  c.arc(280, 130, 5.5, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 3;
  for (const [x, y] of [[236, 150], [252, 164], [238, 180], [264, 184]]) {
    c.beginPath();
    c.arc(x, y, 9, 0.2, 2.4);
    c.stroke();
  }
  // Shield: a lot seen from above, bays either side of the lane.
  c.beginPath();
  c.moveTo(206, 214);
  c.lineTo(306, 214);
  c.lineTo(306, 276);
  c.quadraticCurveTo(300, 316, 256, 338);
  c.quadraticCurveTo(212, 316, 206, 276);
  c.closePath();
  c.fillStyle = '#17181c';
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = '#8f98a3';
  c.lineWidth = 3;
  c.beginPath();
  for (const x of [222, 239, 256, 273, 290]) {
    c.moveTo(x, 262);
    c.lineTo(x, 288);
    c.moveTo(x, 300);
    c.lineTo(x, 330);
  }
  c.stroke();
  c.restore();
  c.lineWidth = 6;
  c.strokeStyle = WHITE;
  c.stroke();
  c.fillStyle = WHITE;
  c.font = '900 34px Arial';
  c.fillText('GRID', 256, 240, 84);
  const line = (t: string, y: number, font: string, max: number, w: number) => {
    c.font = font;
    c.lineWidth = w;
    c.strokeStyle = '#f3dcc0';
    c.strokeText(t, 256, y, max);
    c.fillStyle = '#c9211e';
    c.fillText(t, 256, y, max);
  };
  line('GRID JAYA', 34, '900 62px Georgia, serif', 420, 6);
  line('GERAKAN RAPI ISI DERETAN', 470, '900 34px Arial', 470, 5);
  c.restore();
}
