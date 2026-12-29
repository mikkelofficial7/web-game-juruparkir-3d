#!/usr/bin/env python3
"""Where no invented house may stand (src/geo/KeepClear.ts), from OpenStreetMap.

The game asks the map servers for buildings, streets and small greens only. The
sea, railways, runways, reservoirs and large grounds would look like empty land.
Usage: python3 -I scripts/fetch-keepclear.py <coast+rail.json> <areas.json> > src/geo/KeepClear.ts
Both files are Overpass answers (`out tags geom`) for the box below:
  1. way[natural=coastline]; way[railway~"^(rail|light_rail|subway|construction|narrow_gauge)$"][tunnel!=yes]
  2. wr[...] of leisure, natural, landuse, aeroway, tourism, amenity grounds (see KINDS)
"""
import json, math, sys

S, W, N, E = -6.40, 106.66, -5.99, 107.00
K = 111000.0
MIN = 12000  # m2: smaller grounds are asked for by the game itself or fit between two houses
KINDS = {
    'leisure': 'park golf_course nature_reserve stadium sports_centre water_park marina garden',
    'natural': 'water wetland beach wood sand mud',
    'landuse': 'cemetery military railway port salt_pond basin reservoir farmland forest landfill construction recreation_ground quarry aquaculture orchard industrial',
    'aeroway': 'aerodrome runway taxiway apron', 'tourism': 'theme_park zoo',
    'amenity': 'university school hospital grave_yard', 'power': 'substation', 'man_made': 'wastewater_plant water_works pier breakwater',
}

def pts(g):
    return [(p['lon'], p['lat']) for p in g if p]

def area(r):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))) / 2 * K * K

def thin(l, tol):
    """Douglas-Peucker, tolerance in metres."""
    if len(l) < 3: return l
    (ax, ay), (bx, by) = l[0], l[-1]
    dx, dy = bx - ax, by - ay
    n = math.hypot(dx, dy)
    best, at = 0, 0
    for i in range(1, len(l) - 1):
        px, py = l[i][0] - ax, l[i][1] - ay
        d = abs(px * dy - py * dx) / n if n > 1e-12 else math.hypot(px, py)
        if d > best: best, at = d, i
    if best * K <= tol: return [l[0], l[-1]]
    return thin(l[:at + 1], tol)[:-1] + thin(l[at:], tol)

def ring(l, tol):
    h = len(l) // 2
    return thin(l[:h + 1], tol)[:-1] + thin(l[h:] + l[:1], tol)[:-1]

def join(ways):
    """Ways end to end into the longest lines they make, keeping their direction."""
    left = [list(w) for w in ways if len(w) > 1]
    out = []
    while left:
        c = left.pop()
        go = True
        while go and c[0] != c[-1]:
            go = False
            for i, w in enumerate(left):
                if w[0] == c[-1]: c += w[1:]
                elif w[-1] == c[0]: c = w[:-1] + c
                else: continue
                left.pop(i); go = True; break
        out.append(c)
    return out

def loose(ways):
    """The same for outlines, whose parts may run either way."""
    left = [list(w) for w in ways if len(w) > 1]
    out = []
    while left:
        c = left.pop()
        go = True
        while go and c[0] != c[-1]:
            go = False
            for i, w in enumerate(left):
                if w[0] == c[-1]: c += w[1:]
                elif w[-1] == c[-1]: c += w[::-1][1:]
                else: continue
                left.pop(i); go = True; break
        if len(c) > 3: out.append(c)
    return out

def enc(l):
    o, px, py = [], 0, 0
    for x, y in l:
        ix, iy = round((x - W) * 5e4), round((y - S) * 5e4)
        o += [ix - px, iy - py]; px, py = ix, iy
    return ' '.join(map(str, o))

def inbox(l):
    return any(W <= x <= E and S <= y <= N for x, y in l)

first, second = (json.load(open(f))['elements'] for f in sys.argv[1:3])
coast = join([pts(e['geometry']) for e in first if e['tags'].get('natural') == 'coastline'])
land = []
for c in coast:
    if c[0] == c[-1]:
        if area(c) > 1500: land.append(ring(c[:-1], 4))  # an island
    else:
        # The mainland: land lies left of the line, so it runs east to west here and closes round the south.
        if c[0][0] < c[-1][0]: print('coast runs west to east', c[0], c[-1], file=sys.stderr)
        if abs(c[0][0] - c[-1][0]) > 0.2: land.append(thin(c, 4) + [(W - 1, c[-1][1]), (W - 1, S - 1), (E + 1, S - 1), (E + 1, c[0][1])])
        else: print('loose piece of coast', c[0], c[-1], len(c), file=sys.stderr)
rails = [thin(l, 6) for l in join([pts(e['geometry']) for e in first if 'railway' in e['tags']]) if inbox(l)]
areas = []
for e in second:
    t = e['tags']
    if not any(t.get(k) in v.split() for k, v in KINDS.items()): continue
    if t.get('tunnel') == 'yes' or t.get('location') == 'underground': continue
    rs = [pts(e['geometry'])] if e['type'] == 'way' else loose([pts(m['geometry']) for m in e.get('members', []) if m.get('geometry') and m['role'] != 'inner'])
    for r in rs:
        if len(r) < 4: continue
        if r[0] != r[-1] and t.get('aeroway') in ('runway', 'taxiway'): rails.append(thin(r, 6)); continue
        if r[0] == r[-1]: r = r[:-1]
        if area(r) >= MIN and inbox(r): areas.append(ring(r, 12))
areas = [a for a in areas if len(a) > 2]
print(f'{len(land)} pieces of land, {len(rails)} rails, {len(areas)} areas', file=sys.stderr)
print('// Generated by scripts/fetch-keepclear.py from OpenStreetMap (ODbL). Do not edit.')
print('// Lines of points, each as steps east and north from the one before in 0.00002 degrees, from this corner.')
print(f'export const CORNER = {{ lat: {S:.2f}, lon: {W} }};')
for n, l in (('LAND', land), ('RAILS', rails), ('GROUNDS', areas)):
    print(f"export const {n} = `{chr(10).join(enc(x) for x in l)}`;")
