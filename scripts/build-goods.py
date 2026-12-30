#!/usr/bin/env python3
"""
Goods on the shelves of the clothes and shoe shops (src/world/Shop.ts), from product sheets:
one picture each of a folded T-shirt and folded trousers, seen from the front,
back, left, right and top on white, with a label under each view (aaa/CLOTH.png, PANTS.png).
Caps and shoes are modelled in the round in Shop.ts instead.

Each view is cut out of the white and stretched to a square cell; the five views make a row,
in five colours one under the other: public/goods/<name>.webp, 5 x 5 cells of 256 px. In the
game every item is a box with a view on each side, sized to the proportions printed here
(copy them into ITEMS in Shop.ts when the pictures change).

    python3 scripts/build-goods.py [folder]
"""
import sys
from collections import deque
from pathlib import Path
from statistics import median

from PIL import Image

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else 'aaa')
OUT = Path('public/goods')
CELL = 256
VIEWS = ['front', 'back', 'left', 'right', 'top']

# The first colour is the picture's own; 'top': a patch of the front instead of the top view
# (the folded clothes' top view is another front); 'part': only the darker parts take the colour
# (the suede of the shoe, not its white leather and sole).
# 'white': how light a grey still counts as the white round it (its soft shadow too), as low as the item allows.
ITEMS = {
    'cloth': dict(file='CLOTH.png', white=234, colours=[None, 0x2b2b2e, 0x22325c, 0xb3262e, 0xd9a233], top='patch'),
    'pants': dict(file='PANTS.png', white=222, colours=[None, 0x2e2e30, 0x26324f, 0x58613c, 0x8a8d90], top='patch'),
}


def cut(im, white):
    """The picture with the white round the items see-through: flooded in from the edges."""
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]:
            continue
        seen[y * w + x] = 1
        r, g, b, _ = px[x, y]
        if min(r, g, b) < white or max(r, g, b) - min(r, g, b) > 10:
            continue
        px[x, y] = (r, g, b, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return im


def views(im):
    """The five views, largest pieces first, in sheet order: front, back, left along the top; right, top below."""
    w, h = im.size
    a = im.getchannel('A').load()
    lab = [0] * (w * h)
    boxes = []
    for y0 in range(0, h):
        for x0 in range(0, w):
            if not a[x0, y0] or lab[y0 * w + x0]:
                continue
            q = deque([(x0, y0)])
            k = len(boxes) + 1
            lab[y0 * w + x0] = k
            n, bx = 0, [x0, y0, x0, y0]
            while q:
                x, y = q.popleft()
                n += 1
                bx = [min(bx[0], x), min(bx[1], y), max(bx[2], x), max(bx[3], y)]
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not lab[ny * w + nx] and a[nx, ny]:
                        lab[ny * w + nx] = k
                        q.append((nx, ny))
            boxes.append((n, bx, k))
    big = [(*b, k) for _, b, k in sorted(boxes, reverse=True)[:5]]
    top = sorted([b for b in big if (b[1] + b[3]) / 2 < h / 2], key=lambda b: b[0])
    low = sorted([b for b in big if (b[1] + b[3]) / 2 >= h / 2], key=lambda b: b[0])
    assert len(top) == 3 and len(low) == 2, f'five views: {len(top)} above, {len(low)} below'
    out = []
    for x0, y0, x1, y1, k in top + low:
        # Only this view: not a label or a piece of another one inside its box.
        p = im.crop((x0, y0, x1 + 1, y1 + 1))
        pp = p.load()
        for y in range(p.height):
            for x in range(p.width):
                if lab[(y0 + y) * w + x0 + x] != k:
                    pp[x, y] = (0, 0, 0, 0)
        out.append(p)
    return out


def lum(r, g, b):
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255


def recolour(im, colour, part, ref):
    if colour is None:
        return im
    t = [((colour >> s) & 255) / 255 for s in (16, 8, 0)]
    im = im.copy()
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            L = lum(r, g, b)
            # The shading of the picture over the new colour.
            shade = min(1.3, L / ref)
            c = [min(255, round(255 * k * shade)) for k in t]
            m = max(0.0, min(1.0, (0.88 - L) / 0.08)) if part else 1.0
            px[x, y] = tuple(round(o + (n - o) * m) for o, n in zip((r, g, b), c)) + (a,)
    return im


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, it in ITEMS.items():
        parts = views(cut(Image.open(SRC / it['file']), it['white']))
        if it.get('top') == 'patch':
            f = parts[0]
            parts[4] = f.crop((f.width * 0.25, f.height * 0.5, f.width * 0.75, f.height * 0.8))
        px = [p.getpixel((x, y)) for p in parts[:1] for y in range(0, p.height, 4) for x in range(0, p.width, 4)]
        Ls = [lum(*q[:3]) for q in px if q[3] > 200]
        ref = median([L for L in Ls if L < 0.88]) if it.get('part') else median(Ls)
        sheet = Image.new('RGBA', (CELL * 5, CELL * 5), (0, 0, 0, 0))
        for row, colour in enumerate(it['colours']):
            for col, p in enumerate(parts):
                q = recolour(p, colour, it.get('part', False), ref).resize((CELL, CELL), Image.LANCZOS)
                sheet.alpha_composite(q, (col * CELL, row * CELL))
        sheet.save(OUT / f'{name}.webp', quality=88, method=6)
        f, l, t = parts[0].size, parts[2].size, parts[4].size
        print(f'{name}: front w/h {f[0] / f[1]:.2f}, left d/h {l[0] / l[1]:.2f}, top w/d {t[0] / t[1]:.2f}')


main()
