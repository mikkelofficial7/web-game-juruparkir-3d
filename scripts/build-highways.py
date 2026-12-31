"""Writes what runs above, beside and between the streets of Jakarta: toll roads and their
ramps, flyovers, busways, footbridges, railways, toll gates and power lines.

public/highways.json      every line with its lanes and the height of its deck
src/geo/LiftedData.ts     the stretches of ordinary streets that are flyovers, taken off the ground

Run:  <venv>/bin/python scripts/build-highways.py <java-latest.osm.pbf> [<cache file>]
with the extract scripts/build-cities.py was run on, so both know the same streets.
Data (c) OpenStreetMap contributors, ODbL 1.0.

OpenStreetMap tells which line passes over which (`layer`), not how high. The heights
come from the crossings: every deck clears what it crosses, stays up along a
viaduct, and comes down no steeper than a road or railway does. A bridge over nothing
but water stays level with the street.
"""
import heapq, json, math, os, pickle, re, sys
from collections import defaultdict

BOX = (-6.42, 106.62, -6.04, 107.02)
MLAT, MLON = 0.11057, 0.11132 * math.cos(math.radians(6.2))  # metres per 1e-6 degree
NEAR = 850            # metres past the city borders that come along (as in build-cities.py)
STREET = {'trunk': 5, 'trunk_link': 4, 'primary': 5, 'primary_link': 4, 'secondary': 4, 'secondary_link': 3, 'tertiary': 3, 'tertiary_link': 2, 'unclassified': 1, 'residential': 1, 'living_street': 1, 'service': 0}
TOLL = ('motorway', 'motorway_link')
FOOT = ('footway', 'path', 'steps', 'pedestrian', 'corridor', 'cycleway')
RAIL = ('rail', 'light_rail', 'subway', 'narrow_gauge')
KINDS = ['toll', 'street', 'bus', 'foot', 'rail']  # numbers in the file
CLEAR = {'road': 6.4, 'rail': 7.4, 'foot': 4.2}   # deck top above what passes below
SLOPE = {'toll': 0.045, 'street': 0.07, 'bus': 0.05, 'foot': 0.5, 'rail': 0.03}
END = {'toll': 0.09, 'street': 0.12, 'bus': 0.09, 'foot': 0.6, 'rail': 0.05}  # at most, down to a fixed end
# Ways with a model of their own (src/geo/LandmarkData.ts): not drawn again.
OWN = {525856264, 506871877, 551564894, 506871878, 551564889, 28196854, 456934777, 592542439, 592594090, 1087963924, 1237048663}
ANTASARI = {202077687, 202084399}  # its middle is a model, 10.4 m high
STEP = 25.0
TOP = {0: 9, 1: 10, 2: 16.5, 3: 22.5, 4: 27}  # no layer is higher than this


def read(pbf):
    import osmium
    from osmium import osm
    s, w, n, e = BOX
    where, nodes, ways = {}, [], []
    for o in osmium.FileProcessor(pbf, osm.NODE):
        if s <= o.lat <= n and w <= o.lon <= e:
            where[o.id] = (round(o.lat * 1e6), round(o.lon * 1e6))
            if len(o.tags):
                t = dict(o.tags)
                if t.get('barrier') == 'toll_booth' or t.get('railway') == 'level_crossing' or t.get('power') in ('tower', 'portal'):
                    nodes.append((o.id, t, where[o.id]))
    for o in osmium.FileProcessor(pbf, osm.WAY):
        t = dict(o.tags)
        if not ('highway' in t or 'railway' in t or 'power' in t):
            continue
        refs = [x.ref for x in o.nodes if x.ref in where]
        if len(refs) > 1:
            ways.append((o.id, t, refs))
    used = {r for _, _, rs in ways for r in rs}
    return dict(nodes=nodes, ways=ways, where={k: where[k] for k in used})


def borders():
    out = []
    for m in re.finditer(r'border: \[(.*?)\],\n', open('src/geo/CityData.ts').read()):
        for r in json.loads('[' + m.group(1) + ']'):
            p, y, x = [], 0, 0
            for i in range(0, len(r), 2):
                y, x = y + r[i], x + r[i + 1]
                p.append((x * MLON, y * MLAT))
            out.append(p)
    return out


def num(s):
    m = re.match(r'\s*(\d+(?:\.\d+)?)', s or '')
    return float(m.group(1)) if m else None


def main():
    cache = sys.argv[2] if len(sys.argv) > 2 else None
    if cache and os.path.exists(cache):
        data = pickle.load(open(cache, 'rb'))
    else:
        data = read(sys.argv[1])
        if cache:
            pickle.dump(data, open(cache, 'wb'))
    XY = {k: (lo * MLON, la * MLAT) for k, (la, lo) in data['where'].items()}
    city = borders()

    # A raster of 200 m squares in or near the cities.
    Q = 200.0
    zone = set()
    for r in city:
        ys = [p[1] for p in r]
        for j in range(int(min(ys) // Q), int(max(ys) // Q) + 1):
            y = (j + 0.5) * Q
            xs = sorted(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) for a, b in zip(r, r[1:] + r[:1]) if (a[1] > y) != (b[1] > y))
            for a, b in zip(xs[::2], xs[1::2]):
                zone.update((i, j) for i in range(int(a // Q), int(b // Q) + 1))
    k = math.ceil(NEAR / Q)
    zone = {(i + a, j + b) for i, j in zone for a in range(-k, k + 1) for b in range(-k, k + 1) if a * a + b * b <= k * k + 1}
    near = lambda p: (int(p[0] // Q), int(p[1] // Q)) in zone

    # --- What is what ---------------------------------------------------------
    lines, ground, streets = {}, [], {}
    for i, t, refs in data['ways']:
        h, layer = t.get('highway'), int(num((t.get('layer') or '0').lstrip('-')) or 0) * (-1 if (t.get('layer') or '').startswith('-') else 1)
        up = t.get('bridge', 'no') != 'no' or layer > 0
        layer = max(layer, 1) if up else layer
        if not any(near(XY[r]) for r in refs) or t.get('area') == 'yes':
            continue
        sunk = t.get('tunnel', 'no') != 'no' or t.get('covered') == 'yes' and layer < 0
        L = dict(id=i, t=t, n=refs, layer=layer, up=up)
        if h in TOLL or h == 'busway':
            if not sunk:
                lines[i] = dict(L, kind='toll' if h in TOLL else 'bus')
        elif h in STREET:
            if not sunk:
                streets[i] = L
        elif h in FOOT:
            # Footbridges, and the stairs up to them (picked below).
            if up and t.get('indoor') != 'yes' and h != 'corridor':
                lines[i] = dict(L, kind='foot')
            elif h == 'steps' and not sunk:
                ground.append(L)
        elif t.get('railway') in RAIL and not sunk and layer >= 0:
            lines[i] = dict(L, kind='rail')
    for i in OWN:
        lines.pop(i, None)
    feet = {n for l in lines.values() if l['kind'] == 'foot' for n in l['n']}
    for l in ground:
        if l['n'][0] in feet or l['n'][-1] in feet:
            lines[l['id']] = dict(l, kind='foot', stairs=True)

    # --- Crossings --------------------------------------------------------------
    C = 60.0
    def segments(ls):
        g = defaultdict(list)
        for l in ls:
            for k in range(1, len(l['n'])):
                a, b = XY[l['n'][k - 1]], XY[l['n'][k]]
                for i in range(int(min(a[0], b[0]) // C), int(max(a[0], b[0]) // C) + 1):
                    for j in range(int(min(a[1], b[1]) // C), int(max(a[1], b[1]) // C) + 1):
                        g[i, j].append((l, k, a, b))
        return g
    def hits(l, g):
        """Lines that cross this one without a common node there: (other, segment of this, part along it, segment of the other, part)."""
        seen = set()
        for k in range(1, len(l['n'])):
            a, b = XY[l['n'][k - 1]], XY[l['n'][k]]
            for i in range(int(min(a[0], b[0]) // C), int(max(a[0], b[0]) // C) + 1):
                for j in range(int(min(a[1], b[1]) // C), int(max(a[1], b[1]) // C) + 1):
                    for o, m, c, d in g.get((i, j), ()):
                        if o['id'] == l['id'] or (o['id'], m, k) in seen:
                            continue
                        seen.add((o['id'], m, k))
                        if {l['n'][k - 1], l['n'][k]} & {o['n'][m - 1], o['n'][m]}:
                            continue
                        rx, ry, sx, sy = b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]
                        q = rx * sy - ry * sx
                        if abs(q) < 1e-9:
                            continue
                        t, u = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / q, ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / q
                        if 0 <= t <= 1 and 0 <= u <= 1:
                            yield o, k, t, m, u
    length = lambda l: sum(math.dist(XY[a], XY[b]) for a, b in zip(l['n'], l['n'][1:]))
    drive = segments(streets.values())
    rails = segments(l for l in lines.values() if l['kind'] == 'rail' and l['layer'] == 0)

    # Streets in pieces from junction to junction, so a part of one can be a ramp.
    uses = defaultdict(int)
    for l in streets.values():
        for n in l['n']:
            uses[n] += 1
    pieces = {}
    for i, l in streets.items():
        a = 0
        for b in range(1, len(l['n'])):
            if b == len(l['n']) - 1 or uses[l['n'][b]] > 1:
                pieces[i, a] = dict(l, id=(i, a), way=i, at=(a, b), n=l['n'][a:b + 1])
                a = b
    streets = pieces
    drive = segments(streets.values())

    # --- Flyovers among the ordinary streets --------------------------------------
    # Bridges over another street or a railway, joined where they touch.
    over = {}
    for i, l in streets.items():
        if not l['up']:
            continue
        if l['layer'] >= 2 or any(o['layer'] < l['layer'] and STREET[o['t']['highway']] >= 1 for o, *_ in hits(l, drive)) or any(True for _ in hits(l, rails)):
            over[i] = l
    byend = defaultdict(list)
    for i, l in streets.items():
        for n in l['n']:
            byend[n].append(i)
    group, comps = {}, []
    for i in over:
        if i in group:
            continue
        comp, todo = [], [i]
        group[i] = len(comps)
        while todo:
            q = todo.pop()
            comp.append(q)
            for n in streets[q]['n']:
                for o in byend[n]:
                    if o not in group and streets[o]['up']:
                        group[o] = len(comps)
                        todo.append(o)
        comps.append(comp)
    lifted = set()
    def reach(a, b, skip, most):
        """Metres to drive on the ground from node a to b, or None."""
        best, todo = {a: 0}, [(0, a)]
        while todo:
            d, n = heapq.heappop(todo)
            if n == b:
                return d
            if d > best.get(n, 1e18) or d > most:
                continue
            for i in byend[n]:
                if i in skip or i in lifted:
                    continue
                l = streets[i]
                one = -1 if l['t'].get('oneway') == '-1' else 1 if l['t'].get('oneway') == 'yes' or l['t'].get('junction') == 'roundabout' else 0
                for k, m in enumerate(l['n']):
                    if m != n:
                        continue
                    for s in (1, -1):
                        if (one and s != one) or not 0 <= k + s < len(l['n']):
                            continue
                        e = d + math.dist(XY[n], XY[l['n'][k + s]])
                        if e < best.get(l['n'][k + s], 1e18):
                            best[l['n'][k + s]] = e
                            heapq.heappush(todo, (e, l['n'][k + s]))
        return None
    kept, stay = 0, []
    dropped = {i for i, l in streets.items() if l['layer'] >= 2}  # the game never had these on the ground
    lifted |= dropped
    for comp in sorted(comps, key=lambda c: -sum(length(streets[i]) for i in c)):
        mine = [i for i in comp if i not in dropped]
        if not mine:
            continue
        skip = set(mine)
        size = sum(length(streets[i]) for i in mine)
        # The ramps come along: a way that leads nowhere but up, or comes from nowhere but there.
        ramps = 0
        grew = True
        while grew:
            grew = False
            for n in {n for i in skip for n in (streets[i]['n'][0], streets[i]['n'][-1])}:
                left = [i for i in byend[n] if i not in skip and i not in lifted]
                if len(left) != 1 or ramps > 900:
                    continue
                l = streets[left[0]]
                if l['t'].get('oneway') in ('yes', '-1') and l['n'][0] != l['n'][-1] and length(l) < 420:
                    skip.add(l['id'])
                    ramps += length(l)
                    grew = True
        # Whoever drove over it must still get across, not too far about: from every way on to every way off.
        outside = lambda n: any(o not in skip and o not in lifted for o in byend[n])
        step = defaultdict(list)
        for i in skip:
            l, one = streets[i], streets[i]['t'].get('oneway')
            for a, b in zip(l['n'], l['n'][1:]):
                if one != '-1':
                    step[a].append(b)
                if one not in ('yes', '-1') or one == '-1':
                    step[b].append(a)
        ok, why = size >= 45, 'short'
        for a in [n for n in list(step) if outside(n)]:
            seen, todo = {a}, [a]
            while todo:
                for m in step.get(todo.pop(), ()):
                    if m not in seen:
                        seen.add(m)
                        todo.append(m)
            for b in seen - {a}:
                if ok and outside(b):
                    d = reach(a, b, skip, max(2500, 6 * size))
                    if d is None:
                        ok, why = False, 'no way'
        if ok:
            lifted |= skip
        else:
            kept += 1
            stay.append((round(size), why, streets[mine[0]]['t'].get('name', '-'), streets[mine[0]]['t']['highway'], mine[0][0]))
    for i in lifted:
        if i[0] not in OWN:
            lines[i] = dict(streets[i], kind='street')
    down = [l for i, l in streets.items() if i not in lifted]
    down_nodes = {n for l in down for n in l['n']}
    print(len(lifted), 'street ways lifted,', len(dropped), 'of them new to the game;', kept, 'flyovers stay on the ground: no other way across', flush=True)
    if os.environ.get('SHOW'):
        print(*sorted(stay, reverse=True)[:40], sep='\n')

    # --- Heights ------------------------------------------------------------------
    # Every line cut into steps of at most STEP metres; points shared where the map shares nodes.
    P, chain, serial = {}, {}, [0]
    for i, l in lines.items():
        c = [l['n'][0]]
        P[c[0]] = XY[c[0]]
        cut = {0: 0}
        for k in range(1, len(l['n'])):
            a, b = XY[l['n'][k - 1]], XY[l['n'][k]]
            n = max(1, math.ceil(math.dist(a, b) / STEP))
            for q in range(1, n):
                serial[0] -= 1
                P[serial[0]] = (a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n)
                c.append(serial[0])
            c.append(l['n'][k])
            P[l['n'][k]] = b
            cut[k] = len(c) - 1
        chain[i], l['cut'] = c, cut
    def at(l, k, t):
        """The points of a line either side of a crossing."""
        a, b = l['cut'][k - 1], l['cut'][k]
        f = a + (b - a) * t
        return chain[l['id']][int(f)], chain[l['id']][min(b, int(f) + 1)]
    link = defaultdict(list)
    slope = {}
    for i, c in chain.items():
        s = SLOPE[lines[i]['kind']] * (1.5 if lines[i]['t'].get('highway', '').endswith('_link') else 1)
        for a, b in zip(c, c[1:]):
            d = max(0.5, math.dist(P[a], P[b]))
            link[a].append((b, d * s, d * END[lines[i]['kind']]))
            link[b].append((a, d * s, d * END[lines[i]['kind']]))
    least = defaultdict(float)
    ends_low = set()
    for i, l in lines.items():
        if l['kind'] in ('street', 'toll', 'bus'):
            ends_low |= {n for n in l['n'] if n in down_nodes}
    grounded = segments(down)
    high = segments(lines.values())
    def base(l):
        t, k = l['t'], l['kind']
        if k == 'rail':
            if t.get('railway') == 'subway': return 12.8
            if t.get('railway') == 'light_rail': return 12.6 if t.get('gauge') == '1435' else 9.8
            return 10.4 if t.get('gauge') == '1067' else 12.6
        return {1: 6.6, 2: 12.8, 3: 19, 4: 25}.get(l['layer'], 28) if k != 'foot' else 5.8
    # Viaducts stay up between crossings; short bridges only where something passes below.
    water_only = 0
    for i, l in lines.items():
        if not l['up'] or l.get('stairs'):
            continue
        cross = [h for h in hits(l, grounded)] + [h for h in hits(l, high) if h[0]['layer'] < l['layer']]
        first = {'rail': base(l), 'foot': 5.8}.get(l['kind'], 6.6)
        if l['kind'] == 'rail' or cross or length(l) > 160 or l['layer'] >= 2 or l['kind'] == 'foot' and length(l) > 25:
            inner = chain[i]
            for n in inner:
                if n not in ends_low:
                    least[n] = max(least[n], first)
        else:
            water_only += 1
    for i in list(lines):
        if isinstance(i, tuple) and i[0] in ANTASARI:
            for n in chain[i]:
                if n not in ends_low:
                    least[n] = max(least[n], 10.4)
    height = {}
    def spread():
        """The lowest profile that meets every need and comes down gently; held down where it joins a street."""
        h = dict(least)
        todo = [(-v, n) for n, v in h.items() if v > 0]
        heapq.heapify(todo)
        while todo:
            v, n = heapq.heappop(todo)
            if -v < h.get(n, 0) - 1e-9:
                continue
            for m, s, _ in link[n]:
                q = -v - s
                if q > h.get(m, 0) + 1e-6:
                    h[m] = q
                    heapq.heappush(todo, (-q, m))
        top = {n: 0.0 for n in ends_low}
        todo = [(0.0, n) for n in top]
        heapq.heapify(todo)
        while todo:
            v, n = heapq.heappop(todo)
            if v > top.get(n, 1e18) + 1e-9 or v > 30:
                continue
            for m, _, s in link[n]:
                if v + s < top.get(m, 1e18) - 1e-6:
                    top[m] = v + s
                    heapq.heappush(todo, (v + s, m))
        return {n: min(h.get(n, 0.0), top.get(n, 1e18)) for n in P if n in link}
    pairs = []
    for i, l in lines.items():
        for o, k, t, m, u in hits(l, grounded):
            if l['layer'] > o['layer'] and (o['layer'] >= 0 or l['kind'] != 'rail'):
                pairs.append((l, k, t, None, 0, 0, 'road'))
        for o, k, t, m, u in hits(l, high):
            if l['layer'] > o['layer']:
                pairs.append((l, k, t, o, m, u, 'rail' if o['kind'] == 'rail' else 'foot' if o['kind'] == 'foot' else 'road'))
    for turn in range(14):
        height = spread()
        moved = 0
        for l, k, t, o, m, u, what in pairs:
            below = max(height[n] for n in at(o, m, u)) if o else 0
            want = min(below + (CLEAR[what] if l['kind'] != 'foot' or o else 5.6), max(TOP.get(l['layer'], 31), base(l)))
            for n in at(l, k, t):
                if n not in ends_low and least[n] < want - 0.05:
                    least[n] = want
                    moved += 1
        if not moved:
            break
    bad = sum(1 for l, k, t, o, m, u, what in pairs if min(height[n] for n in at(l, k, t)) - (max(height[n] for n in at(o, m, u)) if o else 0) < 4.6)
    print(turn + 1, 'rounds;', len(pairs), 'crossings,', bad, 'with less than 4.6 m;', water_only, 'bridges over water only stay level', flush=True)
    if os.environ.get('SHOW'):
        import collections
        low = collections.Counter()
        for l, k, t, o, m, u, what in pairs:
            g = min(height[n] for n in at(l, k, t)) - (max(height[n] for n in at(o, m, u)) if o else 0)
            if g < 4.6:
                near_end = min((math.dist(P[at(l, k, t)[0]], XY[n]) for n in (l['n'][0], l['n'][-1])), default=0)
                low[l['kind'], l['t'].get('highway') or l['t'].get('railway'), what, 'steps' if l.get('stairs') else '', 'high' if o else 'ground', round(g), 'end<40' if near_end < 40 else ''] += 1
        print(*low.most_common(45), sep='\n')
    # Rounded off: no kinks where a slope begins.
    for _ in range(8):
        new = {}
        for i, c in chain.items():
            if lines[i]['kind'] == 'foot':
                continue
            for a, b, d in zip(c, c[1:], c[2:]):
                if len(link[b]) == 2:
                    m = (height[a] + 2 * height[b] + height[d]) / 4
                    new[b] = max(m, height[b] - 0.25) if least[b] > 0 else m
        height.update(new)

    # --- Writing -------------------------------------------------------------------
    names, where_name = [''], {'': 0}
    def name_of(s):
        if s not in where_name:
            where_name[s] = len(names)
            names.append(s)
        return where_name[s]
    out, km = [], defaultdict(float)
    back = lambda p: (round(p[1] / MLAT), round(p[0] / MLON))
    for i in sorted(lines, key=lambda i: i if isinstance(i, tuple) else (i, 0)):
        l, t, c = lines[i], lines[i]['t'], chain[i]
        kind, link_ = l['kind'], t.get('highway', '').endswith('_link')
        if t.get('service') in ('yard', 'siding', 'spur') and l['layer'] == 0 and length(l) < 40:
            continue
        # Only where the cities are.
        runs, cur = [], []
        for n in c:
            if near(P[n]):
                cur.append(n)
            elif cur:
                runs.append(cur)
                cur = []
        if cur:
            runs.append(cur)
        lanes = num(t.get('lanes'))
        if kind == 'toll':
            lanes = int(lanes or (1 if link_ else 3))
        elif kind == 'street':
            lanes = int(lanes or (2 if t.get('oneway') == 'yes' or STREET[t['highway']] < 4 else 4))
        elif kind == 'bus':
            lanes = int(lanes or (1 if t.get('oneway') == 'yes' else 2))
        else:
            lanes = 1
        one = -1 if t.get('oneway') == '-1' else 1 if t.get('oneway') == 'yes' or kind == 'toll' and t.get('oneway') != 'no' else 0
        flags = (1 if link_ else 0) | (2 if l['up'] else 0) | (4 if l.get('stairs') or t.get('highway') == 'steps' else 0) | (8 if one else 0) | (16 if t.get('railway') in ('light_rail', 'subway') or t.get('gauge') == '1435' else 0)
        dest = (t.get('destination') or '').split(';')[0].strip() if kind == 'toll' else ''
        for r in runs:
            if one < 0:
                r = r[::-1]
            hs = [height.get(n, 0.0) for n in r]
            # Points that say nothing go: straight on, on an even slope.
            keep = [0]
            for k in range(1, len(r) - 1):
                a, b = keep[-1], k + 1
                pa, pb, ok = P[r[a]], P[r[b]], True
                d = math.dist(pa, pb) or 1
                for q in range(a + 1, b):
                    pq = P[r[q]]
                    f = ((pq[0] - pa[0]) * (pb[0] - pa[0]) + (pq[1] - pa[1]) * (pb[1] - pa[1])) / d / d
                    off = abs((pb[0] - pa[0]) * (pq[1] - pa[1]) - (pb[1] - pa[1]) * (pq[0] - pa[0])) / d
                    if off > 0.12 or abs(hs[a] + (hs[b] - hs[a]) * f - hs[q]) > 0.12:
                        ok = False
                        break
                if not ok or r[k] in ends_low:
                    keep.append(k)
            keep.append(len(r) - 1)
            if len(keep) < 2 or keep[-1] == 0:
                continue
            pts, y, x = [], 0, 0
            for k in keep:
                la, lo = back(P[r[k]])
                pts += [la - y, lo - x]
                y, x = la, lo
            tall = [round(hs[k] * 10) for k in keep]
            d = sum(math.dist(P[a], P[b]) for a, b in zip(r, r[1:]))
            km[kind + (' up' if max(tall) > 30 else '')] += d / 1000
            row = [KINDS.index(kind), i[0] if isinstance(i, tuple) else i, flags, lanes, name_of(t.get('name', '')), name_of(dest), pts]
            if any(tall):
                row.append(tall)
            out.append(row)
    # Toll gates: where, which way the traffic goes, lanes there.
    gates, by_node = [], defaultdict(list)
    for i, l in lines.items():
        if l['kind'] == 'toll':
            for k, n in enumerate(l['n']):
                by_node[n].append((l, k))
    for i, t, p in data['nodes']:
        if t.get('barrier') != 'toll_booth' or i not in by_node or not near(XY[i]):
            continue
        l, k = by_node[i][0]
        a, b = XY[l['n'][max(0, k - 1)]], XY[l['n'][min(len(l['n']) - 1, k + 1)]]
        if l['t'].get('oneway') == '-1':
            a, b = b, a
        gates.append([*p, round(math.degrees(math.atan2(b[0] - a[0], b[1] - a[1]))) % 360, int(num(l['t'].get('lanes')) or 3), round(height.get(i, 0) * 10)])
    crossings = [list(p) for i, t, p in data['nodes'] if t.get('railway') == 'level_crossing' and i in XY and near(XY[i])]
    # High-voltage lines: towers, with the wires from one to the next.
    tower = {i: p for i, t, p in data['nodes'] if t.get('power') in ('tower', 'portal') and near((p[1] * MLON, p[0] * MLAT))}
    ids = {n: k for k, n in enumerate(sorted(tower))}
    wires = set()
    for i, t, refs in data['ways']:
        if t.get('power') == 'line':
            on = [r for r in refs if r in ids]
            wires.update((min(ids[a], ids[b]), max(ids[a], ids[b])) for a, b in zip(on, on[1:]) if a != b)
    doc = dict(names=names, lines=out, gates=gates, crossings=crossings, towers=[list(tower[n]) for n in sorted(tower)], wires=sorted(map(list, wires)))
    text = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
    open('public/highways.json', 'w').write(text)
    parts = defaultdict(list)
    for i in lifted - dropped:
        parts[i[0]].append(streets[i]['at'])
    flat, last = [], 0
    for i in sorted(parts):
        joined = []
        for a, b in sorted(parts[i]):
            if joined and joined[-1][1] == a:
                joined[-1][1] = b
            else:
                joined.append([a, b])
        for a, b in joined:
            flat += [i - last, a, b]
            last = i
    open('src/geo/LiftedData.ts', 'w').write(
        "// Written by scripts/build-highways.py; do not edit by hand. Data (c) OpenStreetMap contributors, ODbL 1.0.\n\n"
        "/**\n * Stretches of streets that are flyovers or the ramps up to them: decks above the ground (Highways), not streets on it.\n"
        " * Three numbers each: the OpenStreetMap way, as a step from the one before, and its first and last point there.\n */\n"
        f"export const LIFTED: readonly number[] = {json.dumps(flat, separators=(',', ':'))};\n")
    print({k: round(v) for k, v in km.items()}, 'km;', len(out), 'lines', len(gates), 'gates', len(crossings), 'crossings', len(tower), 'towers', len(wires), 'spans;', round(len(text) / 1000), 'KB', flush=True)


main()
