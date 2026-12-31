# Dua Ribu Bang: Juru Parkir Simulator

<img src="docs/screenshot.png" width="530" alt="The attendant directs an arriving SUV into the minimarket car park">

Served in (PROD) [https://juru-parkir-game.pages.dev/](https://juru-parkir-game.pages.dev/)

Served in (DEV) [https://main.juru-parkir-game.pages.dev/](https://main.juru-parkir-game.pages.dev/)

A parking-attendant game on real Jakarta streets. Roads, buildings and pavements come from OpenStreetMap and get turned into 3D geometry on load. A round radar shows the streets around you. No tutorial, no hint panel — you just figure it out.

Vite, TypeScript, Three.js, a DOM/CSS HUD and Web Audio. Streets, vehicles, textures and sounds are generated in code; only the people are model files (`public/cast`: about 4 MB for the street, plus one 0.3 MB file for the attendant's chosen outfit), and horns and voices are recordings (`public/sfx`, `public/voice`).

The map loads only after you pick a location. Traffic has over 80 vehicles shaped after models seen on Indonesian roads, from scooters and city cars to taxis, angkot, bajaj, tipper trucks and coaches, all with altered names. Each type has its own details and surfaces: tread and spokes, headlamps, grilles, wooden or steel truck beds, painted tailgates, tarpaulins. Orange cones stand around the parking lot and the other parking areas, whose bays are painted along the real lanes, with worn lines, oil, tyre marks and dust.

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
| `E` | Assign a bay, collect payment (also from cars at food stalls and at every other blue P), tell a car to re-park |
| Hold `E` | Talk a driver into the bay |
| `Q` | Try another bay |
| `P` | Ride a parked motorbike or bicycle (`W`/`S` go and brake, `A`/`D` steer, `Shift` faster, `P` to get off), buy food at a cart or stall (paid from the money collected), sit on a bench or stool, lean on a tree or wall, kick a rubbish bin or a traffic cone (again to stop) |
| `O` | Flashlight on / off (points where you look) |
| `R` | Snap camera behind you |
| `Esc` | Pause |

On a phone or tablet, hold it sideways: arrows sit at the bottom left, and buttons for run, jump, both actions, flashlight, camera and pause at the bottom right. Run keeps going after one tap. Drag to look around, pinch to zoom. The phone's back button pauses or closes a popup.

**Pasang** on the main menu puts the game on the home screen, where it opens full screen and works offline. On an iPhone, use Share → Add to Home Screen. This needs the built site (`npm run build`) over HTTPS or on `localhost`; `npm run dev` has no offline mode.

## How it plays

Cars roll in from the street and wait at the entrance. Point them at a bay, then guide them in if they need it — some park crooked or over the line and you have to fix it. Customers go into the shop, come back and pay; quick, tidy work gets tips. Long waits and skipped payments hurt your reputation and push up the raid risk. Hit 100% and the session ends.

Every other blue **P** on the map is a parking lot you can work at as well: public car parks, minimarkets, malls, markets, restaurants, hotels and hospitals. Vehicles drive in from the street (yellow dot), you wave them in with `E`, and collect when the driver is back (green dot).


### Street life

Thirty kinds of street vendor (tukang bakso, sayur, siomay, sate, roti keliling,
tahu bulat, rongsok and the rest) push their own carts along the pavements and
call out what they sell every 2 to 6 seconds, with a speech bubble and their
trade's sound (a spoon on a bowl, a bamboo block, a jingle…). Six are out at a
time; one that wanders off comes back as another trade. The calls are
spoken too, like everything else people on the street say (`public/voice`, recorded with
`scripts/make-voices.py`). The trades are listed in `src/game/VendorTypes.ts` and
their carts are built in `src/world/VendorCart.ts`, one design per trade, with
surfaces from `CartSkin.ts` and painted panels from `CartArt.ts`. Joggers run the pavements
too, and pedestrians hurry or run across the street when a car comes.
The standing food stalls sell a mix of the same trades (22 of them), each with
that trade's cart, sign, item and price; closed ones are covered with a TUTUP
board.
## Weather

The sky, light and rain follow [BMKG](https://www.bmkg.go.id/)'s forecast (no key) for the kelurahan the attendant is in, asked at the start of a shift and after every 30 minutes of play. Offline, the day is simply fair. BMKG must stay credited as the source.

## Graphics presets

Setelan > Kualitas gambar has four presets. The one that suits your device is marked
"Disarankan" (recommended), from its graphics chip, memory and processor; you can choose
any of them.

| Preset | For | What you get |
|---|---|---|
| **Low** (Rendah): performance priority | Entry-level phones, little memory | Half-size textures, simple light and shadows, minimal reflections, fewer plants, short view. Steady 60 or 30 frames a second, saves battery |
| **Medium** (Sedang): balanced | Mid-range phones, everyday laptops | Standard textures, basic shadows, moderate reflections, medium view |
| **High** (Tinggi): enhanced picture | Flagship phones, gaming laptops, capable computers | Full textures, detailed shadows, clear reflections, dense detail, long view, ambient occlusion on computers |
| **Ultra**: best picture | Premium gaming phones, PCs with a powerful graphics card | Sharpest textures, widest shadows, extra plants and detail, longest view; on computers also glow and finer ambient occlusion |

- Higher presets use more battery and make the device warmer.
- What a device cannot do or hold is lowered or left out by itself, and the resolution drops
  when frames run long.
- The game plays the same in every preset; only the picture differs.
- Textures follow the next time the game is opened, everything else changes at once.

The exact values and measurements are in section 10a of [RULE.md](RULE.md); the code is
`src/game/Graphics.ts`.

## Languages

Indonesian or English, with the ID/EN switch on the cover (or `?lang=en` in the address). The English texts are in `src/i18n/en.ts`; `npm test` fails when one is missing. Signs in the street stay Indonesian.

## Celebrations

Around Natal (5 days), Imlek (5), Independence Day (2) and Idul Fitri (14) the street is dressed up: greetings on banners and billboards, ornaments on power poles and street lamps, strings across the streets, and a centrepiece in public places. The main menu's cover has an animation to match, and fireworks on 1 January. The dates come from [Tanggal Merah API](https://tanggalmerah.upset.dev/) (no key). To look at one on any other day, add `?perayaan=natal`, `lebaran`, `imlek`, `merdeka` or `tahunbaru` to the address.

## Fake brands

Signs, cars, products and uniforms borrow the colours and layout of familiar Indonesian brands with the names tweaked (Indomerat, Toyoda Avanca, gojik). They're all in `src/world/Brands.ts`. When OSM has a real branch at a spot, the tweaked sign goes there; otherwise signs are picked at random. Nothing uses original logo files. They're still close to registered trademarks, so get legal advice before releasing this commercially.

## Places and map data

You choose one of Jakarta's five cities on a map board: Jakarta Selatan (start at Taman Langsat), Pusat (Monas), Barat (Central Park), Utara (JIExpo Kemayoran) and Timur (Velodrome Rawamangun). Each start is beside an official parking area. The map of the whole city (9 to 23 MB) is downloaded once and kept in the browser; only map data is stored, the 3D is built while you play. Walk or drive into another city and its map is fetched on the way.

After `npm run cities`, run `npm run highways` (toll roads, flyovers, railways, power lines), `npm run greens` (green land the city maps leave out), `npm run fuel`, `npm run streets` (distances along the streets), `npm run bridges` (small bridges over the rivers) and `npm run minifuel` (roadside pumps), in that order.

The city maps are in `public/city/`, made by `npm run cities` from an OpenStreetMap extract, so no map API key is needed. Outside Jakarta the game asks Overpass. OSM doesn't have house numbers for these streets, so the lot sits on the right stretch of street rather than on the exact plot.

To add a start place, edit `src/geo/GeoConfig.ts`: the place itself in `LOCATIONS`, and the kelurahan around it in `KELURAHAN` (for the weather). `npm run kelurahan -- <id> <kecamatan codes>` prints the kelurahan rows. The full steps are in `RULE.md`, section 3.

More than 200 famous places (Monas, Istiqlal, Kota Tua, GBK, TMII, the palaces, museums, markets, parks, flyovers and more) have 3D models of their own at their real coordinates. Well-known malls, towers, places of worship, campuses, hospitals and police offices across the city, and every station, bus terminal and Transjakarta halte, stand on their real outlines in a style after the real one. Add `?landmark=monas` or `?at=-6.1754,106.8272` to the address to start there; `RULE.md`, section 9 explains how to add more. `npm run landmarks` and `npm run transit` fetch their outlines again.

Map data © OpenStreetMap contributors, ODbL. Missing building heights are guessed from the building type. The parking lot itself is made up: it's placed on free land next to a real street and an official parking area.

Land that the map leaves empty is filled with fixed houses, alleys, plants and ponds (`src/geo/Kampung.ts`), the same on every visit. The sea, railways and large grounds it keeps off come from OpenStreetMap through `scripts/fetch-keepclear.py`.

## Deploying to Cloudflare Pages (free plan)

Each push to `main` runs `.github/workflows/deploy.yml` (GitHub Actions): tests, build, then two uploads. If a test or the build fails, nothing is published. It can also be started by hand from the repository's **Actions** tab.

| Env | Address | Cloudflare branch |
|---|---|---|
| `PROD` | https://juru-parkir-game.pages.dev/ | `release` |
| `DEV` | https://main.juru-parkir-game.pages.dev/ | `main` |

One-time setup:
- The Pages project's production branch is `release` (a label only; no git branch of that name is needed).
- In the GitHub repository, **Settings → Secrets and variables → Actions**, add `CLOUDFLARE_API_TOKEN` (permission: Account → Cloudflare Pages → Edit) and `CLOUDFLARE_ACCOUNT_ID`.

To deploy from your computer instead: `npx wrangler login` once, then

```
SITE_URL=https://juru-parkir-game.pages.dev npm run build
npx wrangler pages deploy dist --project-name juru-parkir-game --branch release
npx wrangler pages deploy dist --project-name juru-parkir-game --branch main
```

The Node version comes from `.nvmrc`; headers, redirects and the page for unknown addresses are in `public/_headers`, `public/_redirects` and `public/404.html`.

## Search engines and ads

The build fills in full page addresses from the address Cloudflare Pages gives (set `SITE_URL` when using your own domain or building on your computer) and writes `sitemap.xml` and `robots.txt`. After the first deploy, submit `/sitemap.xml` in Google Search Console. Keywords and ad texts for Google Ads are in `docs/SEM.md`.

## Code layout

```
src/
  app/     GameApp (states, scoring, loop), WorldSession (one loaded place)
  geo/     OSM download, parsing, projection, road graph, lot placement
  sim/     Lot layout, paths, steering, collision, parking validation
  game/    Vehicles, traffic, pedestrians, player, camera, input, economy
  world/   Rendering: roads, buildings, lot, props, vehicles, people, sky
  audio/   Sound and voices
  ui/      HUD and menus
  i18n/    Indonesian and English
```

`geo/` and `sim/` don't import Three.js, so `npm test` runs them in Node. Gameplay knobs are in `game/GameConfig.ts`; coordinates of the start places are in `geo/GeoConfig.ts`, those of real places in the generated `geo/LandmarkData.ts` and `geo/TransitData.ts`.
