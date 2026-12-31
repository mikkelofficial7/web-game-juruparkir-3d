"""Writes the green land of Jakarta that the city maps leave out (public/greens.json): parks,
gardens, lawns and woods mapped as relations, and golf courses, orchards, fields, nurseries,
wetlands and nature reserves of any size. No invented house may stand on any of it.

Run:  <venv>/bin/python scripts/build-greens.py <java-latest.osm.pbf>
with the extract scripts/build-cities.py was run on. Data (c) OpenStreetMap contributors, ODbL 1.0.
"""
import json, math, sys
from collections import Counter

BOX = (-6.42, 106.62, -6.04, 107.02)
MLAT, MLON = 110570, 111320 * math.cos(math.radians(6.2))
LEAST = 60  # m2
# Already in the city maps when mapped as a way (scripts/build-cities.py).
HAVE = {'leisure': set('park garden pitch playground'.split()), 'landuse': set('grass recreation_ground forest cemetery village_green'.split()), 'natural': set('wood grassland scrub'.split())}
# 0: looked after, with paths and benches; 1: grass and trees; 2: open field; 3: wet.
KINDS = {
    'leisure': {'park': 0, 'garden': 0, 'common': 0, 'dog_park': 0, 'golf_course': 1, 'nature_reserve': 1},
    'landuse': {'recreation_ground': 0, 'village_green': 0, 'grass': 1, 'forest': 1, 'cemetery': 1, 'orchard': 1, 'plant_nursery': 1, 'greenery': 1, 'flowerbed': 1, 'meadow': 2, 'farmland': 2, 'allotments': 2, 'greenfield': 2},
    'natural': {'wood': 1, 'scrub': 1, 'grassland': 2, 'heath': 2, 'shrubbery': 1, 'tree_group': 1, 'wetland': 3},
    'amenity': {'grave_yard': 1},
}


def kind(t):
    for k, v in KINDS.items():
        if t.get(k) in v:
            return v[t[k]], k, t[k]


def thin(l, tol):
    """Douglas-Peucker, tolerance in metres; points are (lat, lon) in 1e-5 degrees."""
    if len(l) < 3:
        return l
    (ay, ax), (by, bx) = l[0], l[-1]
    dx, dy = (bx - ax) * MLON / 1e5, (by - ay) * MLAT / 1e5
    n = math.hypot(dx, dy)
    best, at = 0, 0
    for i in range(1, len(l) - 1):
        px, py = (l[i][1] - ax) * MLON / 1e5, (l[i][0] - ay) * MLAT / 1e5
        d = abs(px * dy - py * dx) / n if n > 1e-9 else math.hypot(px, py)
        if d > best:
            best, at = d, i
    return [l[0], l[-1]] if best <= tol else thin(l[:at + 1], tol)[:-1] + thin(l[at:], tol)


def area(r):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))) / 2 * MLAT * MLON / 1e10


def rings(ways):
    """The outlines the parts of a relation make, whichever way each part runs."""
    left, out = [list(w) for w in ways if len(w) > 1], []
    while left:
        c, go = left.pop(), True
        while go and c[0] != c[-1]:
            go = False
            for i, w in enumerate(left):
                if w[0] == c[-1]: c += w[1:]
                elif w[-1] == c[-1]: c += w[::-1][1:]
                else: continue
                left.pop(i)
                go = True
                break
        if c[0] == c[-1] and len(c) > 3:
            out.append(c)
    return out


def main():
    import osmium
    from osmium import osm
    s, w, n, e = BOX
    where = {}
    for o in osmium.FileProcessor(sys.argv[1], osm.NODE):
        if s <= o.lat <= n and w <= o.lon <= e:
            where[o.id] = (round(o.lat * 1e5), round(o.lon * 1e5))
    rels, need = [], set()
    for o in osmium.FileProcessor(sys.argv[1], osm.RELATION):
        t = dict(o.tags)
        k = kind(t)
        if k and t.get('type') == 'multipolygon' and 'building' not in t:
            m = [x.ref for x in o.members if x.type == 'w' and x.role != 'inner']
            rels.append((o.id, k, m))
            need.update(m)
    ways, found = {}, []
    for o in osmium.FileProcessor(sys.argv[1], osm.WAY):
        t = dict(o.tags)
        k = kind(t)
        own = k and 'building' not in t and 'highway' not in t and not any(t.get(a) in b for a, b in HAVE.items()) and t.get('amenity') != 'parking'
        if not own and o.id not in need:
            continue
        refs = [x.ref for x in o.nodes]
        if any(r not in where for r in refs):
            continue
        pts = [where[r] for r in refs]
        if o.id in need:
            ways[o.id] = pts
        if own and len(refs) > 3 and refs[0] == refs[-1]:
            found.append((o.id, k, pts))
    for i, k, m in rels:
        for j, r in enumerate(rings([ways[x] for x in m if x in ways])):
            found.append((-(i * 10 + j % 10), k, r))
    rows, tally = [], Counter()
    for i, (k, a, b), r in sorted(found, key=lambda f: f[0]):
        h = len(r) // 2
        r = (thin(r[:h + 1], 1.2)[:-1] + thin(r[h:], 1.2))[:-1]
        if len(r) < 3 or area(r) < LEAST:
            continue
        flat, py, px = [], 0, 0
        for y, x in r:
            flat += [y - py, x - px]
            py, px = y, x
        rows.append([k, i, flat])
        tally[f'{a}={b}{" (relation)" if i < 0 else ""}'] += 1
    with open('public/greens.json', 'w') as f:
        json.dump(rows, f, separators=(',', ':'))
    print(len(rows), 'pieces of green land', dict(tally.most_common()))


main()
