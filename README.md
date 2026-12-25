# Simulasi Juru Parkir 3D

A third-person parking-attendant simulator on real Indonesian streets. Roads,
buildings, land use and pavements come from **OpenStreetMap** and are turned
into 3D geometry at load time. There is no minimap, map view, tutorial or hint
panel, by design.

Stack: Vite, TypeScript, Three.js, DOM/CSS HUD, Web Audio. Every model, texture
and sound is generated in code, so there are no asset downloads.

## Run

```bash
npm install
npm run dev       # opens http://localhost:5180
npm test          # headless checks: map pipeline, bays, full sessions
npm run build     # type-check, then bundle to dist/
npm run preview   # serves dist/ at http://localhost:5181
```

Opening `index.html` by double-clicking it does not work: browsers block modules
and map data on `file://`, so the page shows how to start the server instead.

`?autostart` in the URL skips the menu.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / arrows | Move, relative to the camera |
| `Shift` | Run |
| Mouse | Look (click to capture the pointer, or drag) |
| Wheel | Zoom |
| `E` / `Space` | Act: assign a bay, collect payment, have a car re-park |
| Hold `E` | Guide a driver into the bay |
| `Q` | Offer a different bay |
| `R` | Camera behind the player |
| `Esc` | Pause |

## Gameplay

1. Vehicles drive in from the street and stop at the entry line.
2. Assign a bay (highlighted on the ground). Drivers park with real steering.
3. Guide them, or some will end up crooked or over the line and need fixing.
4. Customers walk to the shop, come back, and pay you. Good service earns tips.
5. Long waits and unpaid exits cost reputation and raise the raid risk. At 100%
   risk the session ends.

## Look-alike brands

Signs, vehicles, products and uniforms use the colours and layout of familiar
Indonesian brands with every name altered (Indomerat, Toyoda Avanca, gojik).
They are all defined in `src/world/Brands.ts`. Where OSM maps a real branch, its
altered sign stands at that spot; elsewhere signs are assigned at random.
Everything is drawn in code, with no original logo files. The designs are still
close to registered trademarks, so get legal advice before a commercial release.

## Locations and OSM data

The game offers three addresses in South Jakarta: Cipete (Jl. Cipete Raya),
Tebet (Jl. Tebet Raya) and Fatmawati (Jl. RS. Fatmawati). Their map snapshots
ship in `public/osm/`, so no map API is needed. OSM has no house numbers for
these addresses, so the lot sits on the right street near the given number, not
on the exact plot. If a snapshot is missing the game tries Overpass, then falls
back to another location.

To change them, edit `src/geo/GeoConfig.ts` and run `npm run osm`.

Map data © OpenStreetMap contributors, ODbL. Heights missing from OSM are
estimated from the building type. The parking lot is fictional: it is placed on
suitable land beside a real street, and may replace a few buildings there.

## Deploy to Netlify

`netlify.toml` has the build command, publish folder, Node version, headers and
redirect. No backend and no settings to fill in. Either:

- **From Git:** import the repository in Netlify and press Deploy. Every push
  redeploys. (`netlify deploy --build --prod` does the same from a terminal.)
- **Drag and drop:** run `npm run build`, then drop the `dist/` folder on
  <https://app.netlify.com/drop>. Drop `dist/`, not the project folder: the
  source needs building before a browser can run it.

## Structure

```
src/
  app/     GameApp (states, scoring, loop), WorldSession (one loaded place)
  geo/     OSM download, parsing, projection, road graph, lot placement
  sim/     Lot layout, paths, steering, collision, parking validation
  game/    Vehicles, traffic, pedestrians, player, camera, input, economy
  world/   Rendering: roads, buildings, lot, props, vehicles, people, sky
  audio/   Synthesised sound
  ui/      HUD and menus
```

`geo/` and `sim/` do not depend on Three.js, so `npm test` runs them in Node.
Tunables are in `game/GameConfig.ts`; coordinates are only in `geo/GeoConfig.ts`.
