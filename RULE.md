# Simulasi Juru Parkir 3D

Vite + TypeScript + Three.js game on OpenStreetMap streets in South Jakarta.
`npm run dev`, `npm test`, `npm run build` (static site, deployed on Netlify).

## Light gameplay rules

Every texture and every piece of OpenStreetMap data must keep the game light
enough to play smoothly on a middle-speed connection (about 5 Mbit/s) and a
modest device. New work follows these rules:

**Textures**
- Paint textures on a canvas at startup (`src/world/Textures.ts`, `make()`).
  Never download image files for textures, models or sprites.
- Keep a texture within 512×512 pixels in all (a tall strip such as
  256×1024 for a pole is fine). Only atlases (signs, decals, shelves) may be
  larger, and never more than 4096×2048.
- Detail that needs no texture belongs in a shader, worked out from the
  geometry (as `src/world/VehicleSkin.ts` does for vehicle wear).
- Light mode (`src/game/Light.ts`: 4 GB of memory or less, the Low quality
  setting, or Data Saver) halves every texture larger than 256×256 and lowers
  anisotropy. Paint at full size; `make()` does the downscaling, so
  painting code never needs to know.

**Map data**
- The start area ships as a snapshot (`public/osm/*.json`, served gzipped and
  cached for a day). Do not fetch the start area from Overpass at load.
- Beyond the start, load the map in 400 m tiles (`src/geo/Tiles.ts`), one
  request at a time, and cache each tile in the Cache API (`parkir-osm-v1`).
  Prune old tiles on a fresh page.
- Ask Overpass only for the tags the game draws, with `out geom qt`. Add a tag
  to the query only when something is built from it.
- Over a slow link (`LIGHT.net`), request tiles earlier (`STREAM.loadAt`) and
  give them longer (45 s) before trying another endpoint.

**Scene**
- Instance repeated props (`PropField`), batch static geometry per material
  (`MeshBatch`), and share materials. Do not create a material per object.
- Spawn people and vehicles only out of the player's view
  (`DynamicWorld.canVanish`). Remove them the same way.
- Draw people within `SEE` (150 m). Drop map tiles more than `STREAM.dropAt`
  away.
