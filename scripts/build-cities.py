"""Writes the map of Jakarta's five cities, as the game ships it.

public/city/<id>.bin   all map data of one city, in compressed squares (see src/geo/CityPack.ts)
src/geo/CityData.ts    the borders, sizes and versions

Run:  python3 -m venv <dir> && <dir>/bin/pip install osmium
      <dir>/bin/python scripts/build-cities.py <java-latest.osm.pbf from download.geofabrik.de> [<work dir>]
Only map data goes in: outlines, streets and names. No 3D model is ever stored.
Data (c) OpenStreetMap contributors, ODbL 1.0.
"""
import gzip, hashlib, json, math, os, pickle, re, struct, sys

CELL = 0.0036          # side of a square in degrees, about 400 m
MARGIN = 850           # metres past the border that come along: what is in view from there
MAX_PART = 24 << 20    # Cloudflare Pages takes files up to 25 MiB
BOX = (-6.42, 106.62, -6.04, 107.02)
CITIES = {'jakut': 'Jakarta Utara', 'jaksel': 'Jakarta Selatan', 'jakbar': 'Jakarta Barat', 'jakpus': 'Jakarta Pusat', 'jaktim': 'Jakarta Timur'}
# The same features as `queryFor` in src/geo/OsmClient.ts, and the tags the game reads (src/geo/OsmParser.ts).
KEEP = set('building building:levels building:colour roof:colour height highway name width lanes oneway junction sidewalk footway bridge tunnel layer area indoor access shop amenity office tourism religion leisure landuse natural waterway parking official operator operator:type'.split())
AMENITY = set('parking fuel school kindergarten college university hospital clinic police fire_station place_of_worship marketplace'.split())
LEISURE = set('park garden pitch playground'.split())
LANDUSE = set('grass recreation_ground forest cemetery village_green'.split())
NATURAL = set('water wood grassland scrub'.split())


def way_ok(t):
    return ('building' in t or 'highway' in t or 'waterway' in t or t.get('amenity') in AMENITY or t.get('shop') == 'mall'
            or t.get('leisure') in LEISURE or t.get('landuse') in LANDUSE or t.get('natural') in NATURAL)


def node_ok(t):
    return 'shop' in t or 'amenity' in t or t.get('highway') in ('crossing', 'traffic_signals') or t.get('natural') == 'tree'


def read(pbf):
    import osmium
    from osmium import osm
    s, w, n, e = BOX
    where, nodes = {}, []
    for o in osmium.FileProcessor(pbf, osm.NODE):
        lat, lon = o.lat, o.lon
        if s <= lat <= n and w <= lon <= e:
            where[o.id] = (round(lat * 1e6), round(lon * 1e6))
            if len(o.tags):
                t = dict(o.tags)
                if node_ok(t):
                    nodes.append((o.id, t))
    print(len(where), 'points', flush=True)
    rels, need, borders = [], set(), {}
    for o in osmium.FileProcessor(pbf, osm.RELATION):
        t = dict(o.tags)
        border = t.get('boundary') == 'administrative' and t.get('admin_level') == '5' and t.get('name', '')
        if 'building' not in t and not border:
            continue
        m = [(x.ref, x.role) for x in o.members if x.type == 'w']
        if border:
            borders[border] = m
        else:
            rels.append((o.id, t, m))
        need.update(r for r, _ in m)
    ways, parts = [], {}
    for o in osmium.FileProcessor(pbf, osm.WAY):
        t = dict(o.tags)
        ok = way_ok(t)
        if not ok and o.id not in need:
            continue
        refs = [x.ref for x in o.nodes]
        if not any(r in where for r in refs):
            continue
        refs = [r for r in refs if r in where]
        pts = [where[r] for r in refs]
        if o.id in need:
            parts[o.id] = pts
        if ok:
            ways.append((o.id, t, refs if 'highway' in t else None, pts))
    rels = [(i, t, [(role, parts[r]) for r, role in m if r in parts]) for i, t, m in rels]
    rels = [r for r in rels if r[2]]
    print(len(ways), 'ways', len(rels), 'relations', len(nodes), 'nodes; borders:', sorted(b for b, m in borders.items() if any(r in parts for r, _ in m)), flush=True)
    return dict(nodes=[(i, t, where[i]) for i, t in nodes], ways=ways, rels=rels, borders={b: [(r, role, parts[r]) for r, role in m if r in parts] for b, m in borders.items()})


MLAT, MLON = 0.11057, 0.11132 * math.cos(math.radians(6.2))  # metres per 1e-6 degree


def thin(pts, tol=6.0):
    """Douglas-Peucker. Each stretch of border by itself, so neighbours share exactly the same line."""
    keep, todo = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        ax, ay, bx, by = pts[a][1] * MLON, pts[a][0] * MLAT, pts[b][1] * MLON, pts[b][0] * MLAT
        l = math.hypot(bx - ax, by - ay)
        far, k = 0, a
        for i in range(a + 1, b):
            x, y = pts[i][1] * MLON, pts[i][0] * MLAT
            d = abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l if l > 1 else math.hypot(x - ax, y - ay)
            if d > far:
                far, k = d, i
        if far > tol:
            keep.add(k)
            todo += [(a, k), (k, b)]
    return [pts[i] for i in sorted(keep)]


def rings(members):
    """The border's stretches joined into closed outlines."""
    left = [thin(p) for _, role, p in members if role in ('outer', '') and len(p) > 1]
    out = []
    while left:
        r = left.pop()
        while r[0] != r[-1]:
            for i, p in enumerate(left):
                if p[0] == r[-1] or p[-1] == r[-1]:
                    r = r + (p if p[0] == r[-1] else p[::-1])[1:]
                    left.pop(i)
                    break
            else:
                raise SystemExit('a border does not close')
        out.append(r[:-1])
    return out


def inside(p, rs):
    c = False
    for r in rs:
        for i in range(len(r)):
            a, b = r[i - 1], r[i]
            if (a[0] > p[0]) != (b[0] > p[0]) and p[1] < a[1] + (b[1] - a[1]) * (p[0] - a[0]) / (b[0] - a[0]):
                c = not c
    return c


def off(p, rs):
    """Metres from a point to the nearest border."""
    x, y, best = p[1] * MLON, p[0] * MLAT, 1e9
    for r in rs:
        for i in range(len(r)):
            ax, ay, bx, by = r[i - 1][1] * MLON, r[i - 1][0] * MLAT, r[i][1] * MLON, r[i][0] * MLAT
            l = (bx - ax) ** 2 + (by - ay) ** 2
            t = max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) if l else 0
            best = min(best, math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y))
    return best


U = round(CELL * 1e6)


def cells_of(pts, line):
    """The squares a shape lies in: all under an area, only those passed through for a line."""
    out = set()
    for q in (zip(pts, pts[1:]) if line and len(pts) > 1 else [pts]):
        la, lo = [p[0] for p in q], [p[1] for p in q]
        for i in range(min(la) // U, max(la) // U + 1):
            for j in range(min(lo) // U, max(lo) // U + 1):
                out.add((i, j))
    return out


def deltas(pts):
    out, a, b = [], 0, 0
    for y, x in pts:
        out += [y - a, x - b]
        a, b = y, x
    return out


def main():
    pbf, work = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None
    cache = work and os.path.join(work, 'jakarta.pickle')
    if cache and os.path.exists(cache):
        data = pickle.load(open(cache, 'rb'))
    else:
        data = read(pbf)
        if cache:
            pickle.dump(data, open(cache, 'wb'))

    square = {}
    def put(e, cs):
        for c in cs:
            square.setdefault(c, []).append(e)
    tags = lambda t: {k: v for k, v in t.items() if k in KEEP}
    for i, t, p in data['nodes']:
        put((0, i, tags(t), [p], None, None), cells_of([p], False))
    for i, t, refs, pts in data['ways']:
        line = 'building' not in t and ('highway' in t or 'waterway' in t)
        put((1, i, tags(t), pts, refs, None), cells_of(pts, line))
    for i, t, m in data['rels']:
        put((2, i, tags(t), None, None, m), cells_of([p for _, q in m for p in q], False))

    def pack(es):
        """One square: words once, ids and points as steps from the one before."""
        es = sorted(es, key=lambda e: (e[0], e[1]))
        words, at, out, last = [], {}, [], 0
        def word(s):
            if s not in at:
                at[s] = len(words)
                words.append(s)
            return at[s]
        for kind, i, t, pts, refs, m in es:
            row = [kind, i - last, [word(x) for kv in t.items() for x in kv]]
            last = i
            if m is None:
                row.append(deltas(pts))
                if refs:
                    row.append([b - a for a, b in zip([0] + refs, refs)])
            else:
                row.append([[word(role), deltas(p)] for role, p in m])
            out.append(row)
        return gzip.compress(json.dumps([words, out], ensure_ascii=False, separators=(',', ':')).encode(), 9, mtime=0)

    made = {}
    os.makedirs('public/city', exist_ok=True)
    ts = []
    for cid, name in CITIES.items():
        found = [m for b, m in data['borders'].items() if name in b]
        assert len(found) == 1, (name, list(data['borders']))
        rs = rings(found[0])
        la, lo = [p[0] for r in rs for p in r], [p[1] for r in rs for p in r]
        extra = math.ceil(MARGIN / 390) + 1
        index, blobs, at = {}, [], 0
        for i in range(min(la) // U - extra, max(la) // U + extra + 1):
            for j in range(min(lo) // U - extra, max(lo) // U + extra + 1):
                mid = (i * U + U // 2, j * U + U // 2)
                if not inside(mid, rs) and off(mid, rs) > MARGIN + 283:
                    continue
                if (i, j) not in square:
                    index[f'{i},{j}'] = [0, 0]
                    continue
                b = made.get((i, j)) or made.setdefault((i, j), pack(square[i, j]))
                index[f'{i},{j}'] = [at, len(b)]
                blobs.append(b)
                at += len(b)
        head = json.dumps({'cell': CELL, 'cells': index}, separators=(',', ':')).encode()
        whole = struct.pack('<I', len(head)) + head + b''.join(blobs)
        for f in os.listdir('public/city'):
            if f.startswith(cid + '.'):
                os.remove(os.path.join('public/city', f))
        n = math.ceil(len(whole) / MAX_PART)
        for k in range(n):
            open(f'public/city/{cid}.{k}.bin', 'wb').write(whole[k * MAX_PART:(k + 1) * MAX_PART])
        print(cid, len(index), 'squares', round(len(whole) / 1e6, 2), 'MB in', n, 'file(s); border', [len(r) for r in rs], flush=True)
        ts.append(f"  {cid}: {{\n    bytes: {len(whole)}, files: {n}, version: '{hashlib.sha256(whole).hexdigest()[:12]}',\n    border: [{', '.join('[' + ', '.join(str(v) for v in deltas(r)) + ']' for r in rs)}],\n  }},")
    open('src/geo/CityData.ts', 'w').write(
        "// Written by scripts/build-cities.py; do not edit by hand. Borders (c) OpenStreetMap contributors, ODbL 1.0.\n\n"
        "/** Per city: size and version of its map file, and its border in millionths of a degree (lat, lon), each point as steps from the one before. */\n"
        "export const CITY_DATA = {\n" + '\n'.join(ts) + "\n} as const satisfies Record<string, { bytes: number; files: number; version: string; border: ReadonlyArray<readonly number[]> }>;\n")


main()
