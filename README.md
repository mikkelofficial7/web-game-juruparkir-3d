# Dua Ribu Bang: Jukir Simulator

<img src="docs/screenshot.jpg" width="500" alt="The attendant directs an arriving SUV into the minimarket car park">

Served in [https://juru-parkir-game.netlify.app/](https://juru-parkir-game.netlify.app/)

A parking-attendant game on real Jakarta streets. Roads, buildings and pavements come from OpenStreetMap and get turned into 3D geometry on load. A round radar shows the streets around you. No tutorial, no hint panel — you just figure it out.

Vite, TypeScript, Three.js, a DOM/CSS HUD and Web Audio. Streets, vehicles, textures and sounds are generated in code; only the people are model files (`public/cast`: about 4 MB for the street, plus one 0.3 MB file for the attendant's chosen outfit).

The map loads only after you pick a location. Traffic has over 80 vehicles shaped after models seen on Indonesian roads, from scooters and city cars to tipper trucks and coaches, all with altered names. Each type has its own details and surfaces: tread and spokes, headlamps, grilles, wooden or steel truck beds, painted tailgates, tarpaulins. Orange cones stand around the parking lot and the other parking areas.

## Run

```bash
npm install
npm run dev       # http://localhost:5180
npm test          # checks the map pipeline, bays and full sessions
npm run build     # type-check + bundle to dist/
npm run preview   # serves dist/ at http://localhost:5181
```

Double-clicking `index.html` won't work — browsers block modules and map files on `file://`, so you'll just get a black screen (the steps are in the console). Add `?autostart` to skip the menu.

## Controls

| Key | What it does |
| --- | --- |
| `W A S D` / arrows | Move (relative to the camera) |
| `Shift` | Run |
| Mouse | Look around (click to capture, or drag) |
| Wheel | Zoom |
| `Space` | Jump |
| `E` | Assign a bay, collect payment (also from cars at food stalls and in other parking areas), tell a car to re-park |
| Hold `E` | Talk a driver into the bay |
| `Q` | Try another bay |
| `P` | Ride a parked motorbike or bicycle (`W`/`S` go and brake, `A`/`D` steer, `Shift` faster, `P` to get off), buy food at a cart or stall (paid from the money collected), sit on a bench or stool, lean on a tree or wall, kick a rubbish bin or a traffic cone (again to stop) |
| `O` | Flashlight on / off (points where you look) |
| `R` | Snap camera behind you |
| `Esc` | Pause |

On a phone or tablet, hold it sideways: arrows sit at the bottom left, and buttons for run, jump, both actions, flashlight, camera and pause at the bottom right. Run keeps going after one tap. Drag to look around, pinch to zoom.

## How it plays

Cars roll in from the street and wait at the entrance. Point them at a bay, then guide them in if they need it — some park crooked or over the line and you have to fix it. Customers go into the shop, come back and pay; quick, tidy work gets tips. Long waits and skipped payments hurt your reputation and push up the raid risk. Hit 100% and the session ends.


### Street life

Thirty kinds of street vendor (tukang bakso, sayur, siomay, sate, roti keliling,
tahu bulat, rongsok and the rest) push their own carts along the pavements and
call out what they sell every 2 to 6 seconds, with a speech bubble and their
trade's sound (a spoon on a bowl, a bamboo block, a jingle…). Six are out at a
time; one that wanders off comes back as another trade. The calls are text only:
nobody in the game has a spoken voice. The trades are listed in `src/game/VendorTypes.ts` and
their carts are built in `src/world/VendorCart.ts`, one design per trade, with
surfaces from `CartSkin.ts` and painted panels from `CartArt.ts`. Joggers run the pavements
too, and pedestrians hurry or run across the street when a car comes.
The standing food stalls sell a mix of the same trades (22 of them), each with
that trade's cart, sign, item and price; closed ones are covered with a TUTUP
board.
## Fake brands

Signs, cars, products and uniforms borrow the colours and layout of familiar Indonesian brands with the names tweaked (Indomerat, Toyoda Avanca, gojik). They're all in `src/world/Brands.ts`. When OSM has a real branch at a spot, the tweaked sign goes there; otherwise signs are picked at random. Nothing uses original logo files. They're still close to registered trademarks, so get legal advice before releasing this commercially.

## Places and map data

Three addresses in Jakarta: Kemang - Jaksel (Jl. Kemang Raya), Cengkareng - Jakbar (Jl. Nurul Amal Raya) and Kelapa Gading - Jakut (Jl. Boulevard Raya). Their OSM snapshots are in `public/osm/`, so no map API key is needed. OSM doesn't have house numbers for these, so the lot sits on the right stretch of street near the number rather than on the exact plot. If a snapshot is missing, the game tries Overpass, then falls back to another place.

Edit `src/geo/GeoConfig.ts` and run `npm run osm` to change them.

Map data © OpenStreetMap contributors, ODbL. Missing building heights are guessed from the building type. The parking lot itself is made up: it's placed on suitable land next to a real street and may replace a few buildings there.

## Deploying to Netlify

`netlify.toml` already has the build command, publish folder, Node version, headers and redirect. Import the repo in Netlify and hit Deploy, or run `netlify deploy --build --prod`. You can also `npm run build` and drag `dist/` onto <https://app.netlify.com/drop> — drop `dist/`, not the project folder, since the source needs building first.

## Search engines and ads

The build fills in full page addresses from Netlify's own `URL` (or set `SITE_URL`) and writes `sitemap.xml` and `robots.txt`. After the first deploy, submit `/sitemap.xml` in Google Search Console. Keywords and ad texts for Google Ads are in `docs/SEM.md`.

## Code layout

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

`geo/` and `sim/` don't import Three.js, so `npm test` runs them in Node. Gameplay knobs are in `game/GameConfig.ts`; coordinates only live in `geo/GeoConfig.ts`.
