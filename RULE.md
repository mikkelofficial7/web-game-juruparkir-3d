# RULE.md: Dua Ribu Bang: Open World Parking Master

The rule book for building and changing this game: what it is, how it is
built, how every system behaves, and the numbers behind it. When code and this
file disagree, fix one of them in the same change.

---

## 1. What the game is

A third-person 3D game in the browser. You play a *juru parkir* (street parking
attendant) on real Jakarta streets taken from OpenStreetMap. You direct cars
and motorbikes into bays, make sure they park neatly, collect the parking
money, and keep the street calm enough that the authorities do not raid you.

- In-game text is in Indonesian (casual Jakarta tone) and English, chosen with
  ID/EN on the cover (section 11b). Code, comments and docs: English.
- One shift lasts 5 real minutes and shows a clock running 08:00 to 17:00.
- No account, no server, no downloads besides the map of the chosen
  street and the current weather.

---

## 2. Tech stack

| Part | Choice |
|---|---|
| Language | TypeScript ~5.4 (strict), ES modules |
| 3D | three.js 0.160.0 (WebGL, `MeshStandardMaterial`, instancing) |
| Build / dev server | Vite 5 (`npm run dev`, `npm run build` = `tsc -b && vite build`, then `scripts/build-sw.mjs`) |
| Tests | Node's built-in `node:test`, bundled with esbuild (`npm test`, `tests/sim.test.ts`), after a type check (`npm run types` = `tsc -b`; plain `tsc -p .` checks nothing here) |
| Map data | OpenStreetMap via Overpass API; the five cities of Jakarta shipped with the game as packed files |
| Weather | BMKG open data, forecast per kelurahan (`src/geo/WeatherClient.ts`), no key |
| Public holidays | tanggalmerah.upset.dev (`src/geo/HolidayClient.ts`), no key |
| Audio | Web Audio API (synthesised sounds, recorded horns and voices) |
| Storage | `localStorage` (settings, last results, and `pas.player.v1`: the player, their last place and the game in progress), Cache API (`parkir-map-v2`, city maps and map tiles; `parkir-app-v1`, the game itself on phones and tablets) |
| Hosting | Static site on Cloudflare Pages, free plan (output `dist`; `.nvmrc`: Node 22; `public/_headers`, `_redirects`, `404.html`) |

No backend, no API keys, no secrets, no analytics. Refreshing the city maps:
`npm run cities`, then `npm run citymap` (section 10, "Map data").

### Folder layout

| Folder | Holds |
|---|---|
| `src/app` | `main.ts` (entry), `GameApp` (game loop, states, player actions), `WorldSession` (everything in one loaded street: world, traffic, people, streaming) |
| `src/game` | Gameplay rules: config, vehicles, traffic, pedestrians, vendors, parking, economy, input, camera, saving, light mode |
| `src/sim` | Pure simulation: lot layout, paths, collision, oriented boxes, parking validation (no three.js) |
| `src/geo` | Locations, Overpass client, OSM parser, projection, road graph, lot site finder, map tiles, real places (`Landmarks`, `CityPlaces`, `City`) |
| `src/world` | Everything drawn: buildings, roads, props, people, vehicles, carts, textures, materials, sky |
| `src/ui` | HUD and menus |
| `src/i18n` | The ID/EN switch and all English texts |
| `src/audio` | Sound |
| `src/styles` | CSS for HUD and menus |
| `public/city` | The map of each city, packed (about 79 MB in all) |
| `scripts` | `build-cities.py` (city maps from an OSM extract of Java), `build-highways.py` (toll roads, flyovers, railways and power lines), `build-greens.py` (green land the city maps leave out), `draw-citymap.ts` (the board for choosing a city), `list-fuel.ts` (all filling stations, for the maps), `find-minifuel.ts` (spots for roadside pumps), `list-streets.ts` (the network of main streets, for distances), `list-bridges.ts` (small bridges over the rivers), `fetch-kelurahan.mjs` (kelurahan rows from BMKG), `fetch-landmarks.mjs` (position and outlines of the famous places), `fetch-transit.mjs` (outlines of stations, terminals and haltes), `draw-avatars.mjs` (pictures of the outfits), `build-sw.mjs` (writes `dist/sw.js`) |

---

## 3. Locations

Defined only in `src/geo/GeoConfig.ts` (`LOCATIONS`). The only other
coordinates in the code are those of real places, in files written by
scripts and never by hand, such as `src/geo/LandmarkData.ts` (`npm run landmarks`),
`src/geo/TransitData.ts` (`npm run transit`) and `public/highways.json` (`npm run highways`) and `public/greens.json` (`npm run greens`). See "City detail" in section 9.

**Jakarta is five cities** (`src/geo/Cities.ts`), and choosing where to work is
choosing one of them. Each has one start place:

| City | id | Start place | Address | Lot street (OSM name contains) |
|---|---|---|---|---|
| Jakarta Selatan (Jaksel) | `langsat` | Taman Langsat | Jl. Langsat I, Kramat Pela, Kebayoran Baru, Jakarta Selatan 12130 | `Langsat I` |
| Jakarta Pusat (Jakpus) | `monas` | Monas | Jl. Medan Merdeka Selatan, Gambir, Jakarta Pusat 10110 | `Medan Merdeka Selatan` (beside the IRTI car park) |
| Jakarta Barat (Jakbar) | `centralpark` | Central Park | Jl. Letjen S. Parman Kav.28, Tanjung Duren Selatan, Grogol Petamburan, Jakarta Barat 11470 | any: an unnamed street of the mall's grounds, by its car park |
| Jakarta Utara (Jakut) | `jiexpo` | JIExpo Kemayoran | Jl. Pesanggrahan Raya, Pademangan Timur, Pademangan, Jakarta Utara 14410 | `Pesanggrahan Raya` |
| Jakarta Timur (Jaktim) | `velodrome` | Velodrome Rawamangun | Jl. Pemuda, Rawamangun, Pulo Gadung, Jakarta Timur 13220 | `Pemuda` |

**The popup "Pilih wilayah Jakarta"** (`src/ui/CityMap.ts`) is a map board after the
owner's picture: the five cities raised, each in its own colour, with a sign giving the
start place and the size of its map ("tersimpan" once saved). The picture
(`public/citymap.webp`) is drawn from the real borders, streets and coast by
`npm run citymap`, never by hand.

**City borders** (`src/game/CityBorder.ts`): the attendant simply goes across, without
a question or a key.
- The map of the next city is fetched when they are 60 m from its border, or six
  seconds of driving; a saved one is there at once. Only while a download is still running does the
  border stop them (a vehicle can back out), with "Memuat data 40%" on screen. A
  failed download is tried again after 12 s.
- **The big map goes across all of Jakarta that is downloaded**: beyond the loaded streets it draws map-only
  sheets while it is dragged (`WorldSession.sheetsBy`, at most 90 kept); nothing of them is built in 3D.
- **Destination**: a click or tap on the big map puts a red and golden pin there, a tap on the pin takes
  it away. In play the pin stands over the spot, or at the edge of the screen on that side, with the
  distance; on the round map it is on the rim. **The distance is the length of the real way along the streets**
  (`src/game/Way.ts`), as in a map app: on foot the shortest way, at the wheel one that keeps to one-way
  streets. Straight only under 40 m, or where no street leads. The main streets come from
  `public/streets.json` (`npm run streets`, after `npm run cities` and `npm run highways`). A ruler on the big map shows its scale. Pin and north sign lie whole on top of the black ring, never cut off by it. It goes within 10 m of the spot (or at the walls of the building it is on), survives a refresh, and a new shift starts without it.
- Maps show the borders as dashed orange lines. A refresh keeps the city, the spot and the vehicle.
- **A shift with a timer stays within 300 m of where it starts** (`CONFIG.roam`, `CityBorder.limit`; straight line from
  the spot the attendant starts at, the same after a refresh). Tanpa batas/bermain santai has no limit; a line of 9 px
  under Lama jaga says so.
  - The attendant, on foot and in anything they drive, stops at the edge as at a closed city border, with "Batas jaga
    300 m. Main santai bisa keliling bebas." on screen. Traffic and other people cross it freely.
  - Both maps show the edge as a dashed orange circle. A pin outside it is refused, on the big map and for a taxi or bajaj.
  - A taxi or bajaj may drive round outside on its way, but lets nobody off there. An angkot or Jeklungko, which goes
    where it likes, is not offered.
  - Who is outside all the same (an old save) can only come nearer. No city map is fetched for beyond the edge.

Rules:
- OSM has no house numbers here, so each point is the right stretch of the
  street (same RW); the lot is placed on that street near the point.
- The map of the whole city is loaded before play (`GEO.radius` round the lot is built first).
- The first entry is the default. An unknown saved id falls back to it.
- `fresh: true` puts a "Baru" badge on a new place in the list. It shows for
  exactly as long as the "Baru" badge on the cover (one date, in `index.html`).
- The lot site finder (`SiteFinder.findSite`) picks a frontage on a road whose
  name contains the street text, at least 5 m wide, with no street crossing the
  lot, preferring lively frontages (buildings around and across the street).
- **An open place starts at an official parking area** (`beside: true`): the lot goes
  to the frontage nearest to the point, within 45 m of a public parking area mapped
  in OSM, and **never takes a building away**.
- A saved shift knows where its lot was (`lotKey`) and where the attendant stood (lat/lon). When an update
  has moved the lot, money and time stay and the attendant is put back at that lat/lon; the borrowed
  vehicles and the map pin do not come back. A save from before lat/lon was kept starts at the lot.
- Lot sizes tried, largest first: 44×26 m, 38×26 m, 34×26 m.

**Rule: adding or moving a location always updates `src/geo/GeoConfig.ts` in both
places, `LOCATIONS` and `KELURAHAN`.** Do all of this in the same change:
1. `LOCATIONS`: id, label, street text, city, coordinates and the full
   address, with the kelurahan spelled as BMKG does.
2. Its city's map already holds the place; nothing to download.
3. `KELURAHAN`: every kelurahan within about 4 km, or the weather there is that of
   another part of town. `npm run kelurahan -- <id> <kecamatan codes>` prints the
   rows to paste; give the kecamatan of the place and those around it.
4. The table above and "Places and map data" in `README.md`.
5. `npm test`: it fails when the kelurahan in the address is not in the table, or
   fewer than five are within 4 km. Then start a shift there and check Jeda shows
   that kelurahan, or a direct neighbour (the closest centre counts).

When a location is removed, remove the kelurahan only it used.

---

## 4. Starting a shift

1. **No map is loaded until the player picks a location.** On first open the
   menu shows only the backdrop. **Mulai Jaga** or the location button opens
   the map board with the five cities; choosing one loads that map and then opens the character
   panel. "Pilih jalan" returns to the list. Only a refresh during a
   shift, on its result or on the game over loads the map by itself, to go back there (step 6).
   **Cover**: `public/cover.png` (1672×941, 2.3 MB; never let it grow past 3 MB),
   a still picture. `public/favicon.png` and the app icons in `public/icons/` are cut
   from it: the attendant's head. It is the **permanent background of the main menu**, from
   the first moment, before, during and after the loading of a location. It
   never covers the menu: the buttons can be used at once, and while a location
   loads a progress bar (`#menu-load`, as wide as the rows of buttons, 30 px high) stands above the buttons in place of the line "Mangkal di", with the
   loading text in it. Mulai Main keeps its name, never the progress, and is off until it is done; the tiles keep working.
   **Every loading text reads "Memuat data 45%"** ("Loading data 45%", `loadingText` in `src/i18n`): the bar on
   the menu, the loading screen, the black opening screen, the map of the next city and new streets while walking.
   The loading screen is black with the title of the game (`title.webp`) above that text, scratched free like a
   scratch card and scratched away again without end; with less motion it is simply there. It is never cut off
   halfway: loading that is done sooner waits until the title is whole or gone (`src/ui/LoadingTitle.ts`),
   then shows "Memuat data 100%" for 0.3 s.
   **Opening the page plays `public/loading_sound.mp3`** (3.1 s, at the volume of Setelan), never a refresh. The screen
   stays until the sound is over, and the scratching keeps such a pace that the title is whole just then. Browsers
   refuse sound before the first click, tap or key on a page they do not know well: then it starts with that
   touch, if the loading screen is still there; if there is none, nothing waits for it.
   Loading a place is one percentage that never runs back: the download is the first 60%, building the streets
   the rest (all of it with a saved map).
   Every popup closes with its close mark (top right), Esc, or a click outside
   its panel; there is no Tutup button.
   Jeda and every other popup, the result and the error screens share one look
   (`src/styles/dialogs.css`): see-through dark glass with a blurred back, a thin
   orange edge, capitals on titles and buttons, the main button in one
   plain glowing orange, no stripes or gradient, and the others outlined. The main menu keeps its own.
   Jeda shows: the badge "Jaga berjalan", the title "Dijeda", place · device
   time (computers only) · weather; Lanjut Jaga; five tiles Peta, Kontrol,
   Setelan, Refresh and Ulang Jaga (red); Balik ke Menu Utama; the shift overview
   (earnings, free car and bike spots, reputation, raid risk). Computers also
   show each button's key and a footer of hints; phones and tablets get a close
   mark and shorter button names. Over the main menu only the title, Lanjut and
   the tiles show, with Peta, Refresh and Ulang greyed out.
   **Refresh** (`refresh` in `GameApp`) does what reloading the page does, behind the popup and without the loading screen: the game is saved, the map,
   the streets and everybody in them are made anew, and the shift goes on from what was saved, still paused, with the clock standing still. Its tile shows
   "Memuat data <n>%"; meanwhile only Menu Utama works, which calls it off. When it fails, the old street stays and a toast says so. Like a
   reload it ends a taxi ride at the kerb. A newer version of the game only comes with a real reload.
   Buttons rest in the game orange 25% darker (`--accent-dark`, white text) and
   light up to the full orange (`--accent`) under the pointer.
   Batal buttons are grey. In the Jeda popup, Ulang Jaga and Menu Utama ask for
   confirmation first, since the running shift is lost; after a finished shift
   they do not.
   On the main menu only Mulai Main is big; Setelan, Kontrol and Tentang are a
   row of three tiles under it (a fourth, Pasang, on phones and tablets that can
   install the game), 30% see-through, each with an inline SVG icon.
   Under ID/EN, an info icon with "Saya tidak tahu cara memainkan ini" (10 px, `#menu-help`) leads to the questions (FAQ) of
   the about page in the language chosen; the first one tells how to play.
   Always in proportion: never stretched, it fills the window and is cropped
   from the centre. The title is a separate picture (`public/title.webp`) laid
   over it, so the crop never cuts it. It ends left of the attendant's face. While the menu
   is up the 3D street is not drawn.
   Look: the owner's painted picture: Jakarta at sunset, the attendant in an orange helmet
   and vest with a lightstick. The title takes its colours: heavy slanted letters in cream
   (sky) and orange (vest) with a dark blue outline, and "Open World Parking Master" in white
   on the blue of the parking sign.
   **Device** (`src/app/device.ts`): phones and tablets get the touch look, also
   with the browser's "desktop site" on (`deviceOf` looks at touch, screen size
   and `window.orientation`, which that mode does not change). Browsers do not
   tell the size in inches, so a small laptop counts as a computer and keeps
   keyboard and mouse.
   **Window** (`src/app/viewport.ts`): it must be at least as wide as it is high,
   and on a computer at least 640×480. Otherwise a notice shows and the game is
   not fetched; it opens by itself once the window fits. On a phone or tablet
   the notice asks to turn it sideways; on Android a button there does it, in
   full screen. Made too tall or small during play, the
   game pauses behind the notice.
2. **Name rule: the name must have at least 3 characters** (leading and
   trailing spaces do not count; at most 100). The start button stays disabled
   below 3, and Enter shows "Nama minimal 3 huruf." instead of starting. On phones
   and tablets the Enter key of the on-screen keyboard only closes the keyboard.
   Constants: `MIN_NAME_LENGTH = 3`, `MAX_NAME_LENGTH = 100`
   (`src/game/Character.ts`).
3. **Lama jaga** (shift length), pick one: 5, 10, 15 or 30 minutes, or
   "Tanpa batas/bermain santai" (no timer: the shift runs until you leave it). Saved
   with the character (`SHIFT_MINUTES`, `src/game/Character.ts`). The time
   left shows under the collected money as a stopwatch: a ring that empties
   and big m:ss digits, green, amber in the last minute, red and pulsing in
   the last 30 s; "∞ tanpa batas waktu" without a timer. The clock itself is
   the device's real time, with the weekday and the part of the day beside
   it ("01:42  Sabtu · Malam"): Pagi
   04:00–10:59, Siang 11:00–14:59, Sore 15:00–17:59, Malam 18:00–03:59.
4. Choose an outfit (`src/game/Character.ts`): a vest, **Rompi Oranye**, **Rompi Biru** or
   **Rompi Hijau Stabilo**, each with a lightstick. The uniforms (Versi Resmi) and special
   costumes are not offered here but sold in the clothes shops (section on clothes and shoe shops);
   with one of them on, this form opens at Rompi Oranye, so a new game starts in a vest.
   The attendant is one man in every outfit, modelled on the owner's reference
   picture: heavy-set with a belly, short dark hair, light stubble.
   The vest goes over a grey T-shirt with khaki cargo shorts and
   sneakers (`CASUAL`). Each outfit is its own model (`public/cast/mc-<outfit
   id>.glb`); the choice on this form decides which one is worn. Passers-by
   have their own builds.
   **A vest is worn with its own hat or without one:** two small arrows beside the head of the attendant in the middle take the hat
   off and put it on (`OutfitPager.offerHats`). Only that one changes; each vest keeps what was chosen with it, the hat on to begin with. Saved as `hat`
   (true or false) and worn through `worn()` in `Character.ts`. The clothes shops have no such arrows: there an outfit comes with its hat.
   **The outfit is chosen like an avatar** (`src/ui/OutfitPager.ts`): a pager on the
   left with one picture to a page and the neighbours looking in from both sides. The
   page in the middle is the choice; swipe, drag with the mouse, press an arrow (on
   screen or ← →), or tap a neighbour. The model is fetched only when the pager comes to rest. Name, Lama
   jaga and the buttons are on the right.
   The pictures (`public/avatars/<outfit id>.webp`, 15-35 KB) are taken of the real
   attendant by `npm run avatars` (needs Chrome), never by hand.
   On phones and tablets the form has no title, and Lama jaga is a dropdown (the
   game's own list, not a `<select>`). It must fit a 667×331 screen without
   scrolling. A computer keeps the title and the time buttons.
   Mulai Jaga first shows a black screen with a progress bar for 3 s
   (`OPENING_MS`); the shift, its timer and all sound start after it. Main
   Ulang, Main Lagi and a refresh go straight in.
5. Every shift starts with the attendant **leaning on the parking post**
   (`WorldSession.start`), on a side with room for the camera, which looks at
   them from the front at an angle. Any move or P ends the lean.
6. The game in progress is saved in `pas.player.v1` (section 12) every 2 s, when the page is hidden and
   when it closes. What older versions stored is cleared (never the saved map).
   **Opened anew, the game always starts on the main menu; a refresh shows again what was there before it,** on every
   device, installed or in the browser. Opened anew is a new tab, the address entered again, or the app started again: a saved
   casual game then waits behind Muat Game, and a timed shift is over. A refresh (`RELOADED` in `src/app/device.ts`; coming back with the browser's
   back button counts too) goes from the menu to the menu, and from a shift, timed or casual, straight back into it
   at the same spot; from Jeda back to Jeda; from the result or the game over to that same popup. Popups (Setelan, a shop, the map) are not opened again.
   What was shown is kept in `pas.page.v1` in `sessionStorage` (`LastPage` in `SaveManager`, written by `GameApp`), so each tab has its own and it goes with the
   tab; none means the menu. A pause less than 1 s before the refresh does not count: clicking the browser's refresh button causes it.
   **A new full screen of the game gets its own `LastPage`, and a way back in `GameApp.reopen`.**
   - **Casual play (Tanpa batas) is a saved game.** It stays across refreshes and later visits, and Ke Menu keeps
     it (its popup says "Data otomatis ke simpan"; for a timed shift, and for Main Ulang, it warns that the money collected is lost). **Muat Game** (English: Load Game) stands beside Mulai Main, half the
     row each, always, saved game or not. It opens a popup (`#modal-saves`, `UIManager.showSave`) with the saved game (name, city, money, when it was saved) and
     **Lanjut Main**, **Ekspor data**, **Unggah data tersimpan** and **Hapus data tersimpan** (asks first, then clears the saved game like Mulai Baru; name and settings stay); without a saved game it says so and has only the upload.
     Lanjut Main loads the saved game's place if another is on screen, then goes on with it after the same 3 s opening. **Mulai Main then asks first** ("Mulai main dari awal?": the last
     saved game will be cleared): Mulai Baru clears it at once and goes on to the city or character popup, Batal
     keeps it. Mulai Main, Main Ulang or a timed shift starts anew and
     replaces it. Game over and a raid end it.
   - **Ekspor data** (`src/ui/ExportSave.ts`), in Muat Game and only while there is a saved game, gives the
     player their saved game as an encrypted file, `Dua-ribu-bang-<YYYYMMDD-HHMMSS>.pkr`, **never as plain JSON**. Inside is JSON:
     `game`, `version`, `exportedAt` and `player` (all of `pas.player.v1`). `src/game/SaveFile.ts` encrypts it with AES-256-GCM (Web Crypto),
     with a key for each file from HKDF-SHA-256, a random salt and nonce; a file changed in any byte is refused. The game opens it by itself, so
     the key (`GAME_KEY`, never change it: old files become unreadable) is part of the game's code: it stops reading and editing a save, not
     somebody who takes the code apart. That would need a password or a server. Browsers encrypt only on https and localhost. A computer downloads it; a phone or tablet opens the share sheet where that takes such files, else
     downloads too. Nothing is sent anywhere by the game.
   - The two rows of buttons on the menu always have the same total width, whatever buttons are in them.
   - **Unggah data tersimpan** is always in Muat Game.
     It decrypts such a file and reads it back in, on the device only. **A game saved already is replaced**, after "Ganti data tersimpan?"
     (asked only once the file proved good; Batal keeps it). The popup then shows it, with Lanjut Main to go on with it; name, outfit and
     shift length come along. `readExport` (`src/game/SaveManager.ts`) takes only the fields it knows, each checked, so **a new field in
     `LiveShift` or `PlayerSave` goes there too**; any other file is refused with a message and changes nothing.
   - **Starting a new casual game (Mulai Main or Main Ulang with Tanpa batas) clears all of `pas.player.v1`**
     (`SaveManager.resetPlayer`): nothing of an earlier game or player stays but the results (`summary`). Only those, the name, outfit and shift
     length just confirmed on the start screen, and the place the game starts at, are written again; the
     new game itself follows within 2 s. Lanjut Main never clears it.
   - **A timed shift** survives only a refresh; on a fresh visit and on Ke Menu it is over. Every tab shares the one save: the tab that saved last wins.

---

## 5. Controls

**Rule: every new control works on both desktop and mobile.** Whenever a button
or control is added or changed, do all of this in the same change:
1. Desktop: a key (`src/game/InputManager.ts`).
2. Mobile: an on-screen button with an icon, no text (`#touch-grid` and the
   `i-…` icons in `index.html`, wired in `src/ui/TouchControls.ts`), or a clear
   touch gesture. Both call the same action.
3. The prompt on screen shows the key on desktop and the icon on mobile.
4. The Kontrol popup explains it in both lists (`for-keys` and `for-touch`).
   On a computer it has two sections side by side (Gerak & kamera, Aksi) and
   must fit a 1024×600 window without scrolling.
5. Update the tables here and in `README.md`.
6. Check it on a desktop window, a small phone held sideways (667×331) and a
   tablet: nothing overlaps, and it can be reached with the thumbs.

**Touch** (`src/ui/TouchControls.ts`, `src/styles/touch.css`, only with
`body.touch`; keys still work if a keyboard is attached):
- Bottom left: four arrows as one pad; a finger between two walks diagonally.
- Bottom right, pictures only: flashlight, camera to the back, pause / run, jump,
  Action 2 (= P), Action (= E, can be held to guide). The button for what is on
  offer lights up.
- **Driving**: bottom left only the left and right arrows, on the same line as
  the horn button. Bottom right only flashlight (two wheels), horn (a trumpet),
  and two drilled pedals: brake (wide, hold to reverse) and gas (tall), drawn
  like the other buttons (see-through body, white line), orange while pressed. The line at the bottom says "Turun" / "Keluar" and is tapped
  to get out; a small pause button sits in it, since the grid has none.
- Run: one tap keeps running ahead; left/right steer. It ends with another tap,
  the down arrow, either action button or a pause. Jump, flashlight and camera
  do not end it.
- Drag on the street to look round, pinch to zoom, tap "ganti tempat" in the
  prompt to choose another bay (= Q).
- The parking card has two short rows: Mobil and Motor as taken/all places and
  Antre, then the Nama baik and Razia meters.
- Map, parking card and notes sit at the top left; money and target at the top
  right, with the clock card to their left (only time, weekday, part of the
  day, weather and name; below 800 px wide the weather is a picture and degrees).
- Right above the right-hand buttons: what to do (the shift's task, or "Parkir
  gratis…" away from the lot; `.duty-card`), with the connection bars to its
  right (`src/ui/Signal.ts`): three green = good (an answer from the game's own
  server within 0.4 s), two orange = slow (within 1.5 s), one red = slower,
  failed or offline; checked every 10 seconds. Above the card,
  stacked, at most two: "Balik jaga parkir.", "Lahan ditinggal…" and how
  customers react ("lumayan rapi", "miring", "kabur, capek nunggu", "pergi
  nggak bayar"; `HUD.notifyDuty`, `#touch-duty`). Money and shopping notes stay
  at the left.
- Phones up to about 6.1 inch (at most 860×400 CSS pixels): notes at 11px.
- Kontrol explains these buttons instead of the keys. Picture quality starts at
  Sedang, on a weak phone at Rendah (10a), until the player changes it; "Kurangi animasi" is not shown.
- Phones and tablets have their own version of the four graphics presets (10a).

| Key | Action |
|---|---|
| W A S D / arrows | Walk |
| Shift | Run (while there is stamina, section 5) |
| Space | Jump (climbs onto short things: stools, benches, low walls, shrubs) |
| Mouse | Look (pointer lock) |
| Wheel | Zoom |
| R | Camera back behind the attendant |
| **E** | Parking action: direct a car to a bay, collect payment (main lot, food stalls, every other blue P), tell a driver to re-park; with nothing to do, wave traffic on with a whistle |
| E (hold) | Guide a driver into the bay |
| Q | Choose another bay |
| **P** | Non-parking action: **drive a parked car, motorbike or bicycle** / get off, **hail and ride a taxi or bajaj**, **buy food**, sit down / stand up (benches seat 3, so you can sit beside someone), lean on a tree, any pole (power pole, street lamp, traffic light, sign post) or wall / stop, kick a rubbish bin or a traffic cone |
| **O** | Flashlight on / off |
| **F** | Eat or drink the next snack in the pocket; while eating: put the food away |
| **I** | Smoke, with cigarettes in the pocket: 4 presses finish one |
| Esc | Pause (the Jeda popup, titled "Dijeda") / resume |
| In Jeda: M, C, S, F, R, Q | Peta, Kontrol, Setelan, Refresh, Ulang Jaga, Menu Utama |
| In Jeda: arrows, Enter | Move between the buttons, press one (Lanjut is chosen first) |

Rules:
- E is for parking only and always does a parking act. P is for everything
  else.
- Getting in a cab and hailing one (P) come before every other P but buying food: a cab does not wait long.
- Prompt priority on screen: parking action (E) → collect at a stall or other
  P (E) → wave a waiting vehicle in at another P (E) → stand up / stop leaning (P) → buy food (P) → sit / lean /
  kick (P).
- **Driving (P)**: any parked car, motorbike or bicycle whose owner is away can
  be taken: at the main lot, in other parking areas and in
  front of shops and houses, motorbikes as well as cars (not one with its rider on it, nor one stopped at a
  food stall; public transport and passing traffic never stop to be taken). On
  a computer: W or ↑ gas, S or ↓ brake then reverse, A/D or ←/→ steer, **Shift
  horn** (bell on a bicycle; section 11), P gets out, braking first. One speed: cars 18 m/s
  (65 km/h), motorbikes 12.5 (45), bicycles half that and silent. E and Space do
  nothing. The baton, stick or flag is put away; in a car the attendant is not
  seen, there is no flashlight and the camera stands further back. Nothing
  drives through walls, vehicles, carts or people.
- **Cars beside the streets** (`src/game/StreetCars.ts`): about 9 private cars
  stand within 150 m, two of them within 60 m at the start of a shift, at new
  places every time, for the attendant to drive. Their owners never come, so
  there is no fee. They stand off the carriageway along small streets (no
  primary or secondary roads), along the kerb or backed in with the nose to the
  street: never in the lot, a parking area or a filling station, on a pavement or
  a walkway, by a food stall or shop counter, or where traffic turns. New ones
  appear, and old ones go, only out of sight. Numbers in `CONFIG.streetCars`.
- **Vehicles by places** (same file, `CONFIG.placeCars`): up to 14 within 150 m,
  at most 3 at each hospital, filling station, school, mall, place of worship,
  office, police station, station or famous place. **Every kind in `Fleet.ts`
  except angkot**: also taxis, trucks, buses, bajaj, bicycles, police and army,
  each kind coming up before any repeats. They stand on open ground beside the
  building with a clear way to a street, not before the middle of a long front
  (the doors) nor on the squares of famous places. No fee. A place without room
  has fewer, or none. A police car's lights flash only with someone in it.
  Three in ten car-sized spots there get a taxi or bajaj (`CONFIG.placeCars.cabs`).
  **A taxi or bajaj standing by a place has its driver standing beside it** (by the
  driver's door on the right, else the other side, else in front; `syncOwners` in
  `src/app/WorldSession.ts`): he turns to the attendant within 9 m and
  waits for passengers like the ones at famous places: P gets in ("Naik …"), the map asks where to, and **he drives**
  (next points). **The attendant can drive public transport only when no driver is
  in or beside it** (`bikeNear`): a taxi parked in the lot, an angkot or Jeklungko left in a parking bay, a bus by a place.
- **Steering** (`CONFIG.ride`: `lock`, `grip`, `wheel`, `bend`), the same left and right for everything the attendant drives:
  the wheel goes over in about a fifth of a second (a little slower at speed), so a tap is a small correction and holding it a full turn;
  letting go or steering the other way straightens it faster still. Long vehicles turn their wheels further, heavy ones hold the road
  less. In a full bend it eases off to 68% of the top speed by itself, so a 90° corner takes at most 2 s on two wheels,
  3 s in a car and 4 s in a bus or truck. On phones the arrows know in between: the further the finger from the middle, the tighter
  the bend. The camera swings round behind faster than on foot.
- **Taxis and bajaj wait at every famous place** (`CONFIG.ranks`, `fillRanks`): up to 4
  on open ground within 110 m of its parking, and in half the car bays of a mapped
  parking area there. Those have their driver in them and take passengers (next point);
  so does a taxi or bajaj with its driver standing beside it (by a place, above). **Most public transport
  passes famous places**: on streets within 60 m of one, 45% of the traffic is
  taxis, bajaj, angkot and Jeklungko; everywhere else 20% (`CONFIG.traffic.hubShare`,
  `elsewhere`). In mapped parking areas away from famous places 15% of the car bays
  (`otherBays`) have one of the four. A taxi or bajaj in
  a mapped bay has its driver in it; an angkot or Jeklungko there has none, and can be driven.
- **Riding in a taxi or bajaj** (`CONFIG.cabs`, `src/game/CabRide.ts`): P gets in one that waits (at a
  rank, by a place, in a bay), or first hails a free one coming along the street ("Setop …"), which pulls up at the
  kerb and waits 25 s. **It always stops with its front to whoever called, just short of them** (`stopBy`, `latFor` in `CabStops.ts`):
  1–2.5 m ahead of its bumper, over to the kerb where the street is wide, never past them or with its side or back to them. Only one
  coming on their own side of the street can be called; while it comes it follows them when they walk on. They get in from 2.5 m. They sit down in it, a small popup with a map opens (`src/ui/RideDialog.ts`) and the game stands still:
  the player puts the pin where they want to go, and **Berangkat** works once a street for cars leads there.
  Below the map, a button for each kind of building icon in view (as in the legend: famous place, station,
  terminal, halte, hospital, school, masjid, filling station, minimarket, clothes shop, shoe shop, barbershop, workshop;
  `onSpots` in `BigMap.ts`, `spots` in `RideDialog.ts`) puts the pin on the nearest one of that kind in view to
  the attendant; the cab drops them at the street nearest to it. A pin moved by hand turns the button off.
  The pin set before is still there. **Batal** (or the close mark, or Esc) puts the pin back as it was and the attendant
  out at the kerb; a cab that was called drives on at once (close past them, and after 8 s even if something stands beside it), one at a rank, by a place or in a bay goes on waiting there. The driver takes the shortest way by car (`Way.path`): one-way streets kept,
  on the left, no turning round on the spot unless there is no other way, over the map as it loads. At the
  spot the cab pulls up at the kerb, the attendant gets out and the pin goes; where no car gets nearer
  than 40 m the pin stays, for the rest on foot. P gets off anywhere; another pin on the big map changes
  the way. It is free, and unhurt by traffic. The attendant is seen on the bench of a bajaj, not in a taxi.
  **After a reload, or Refresh in Jeda, they are still in it and it drives on** (any taxi, bajaj, angkot or Jeklungko; `cleanRide`, `CabRide.save`
  and `bringBack`, `WorldSession.rideOn`): the same vehicle at the same spot, its meter or stops counted on. It waits until the street round it is built (45 s at most).
  A taxi or bajaj asks the way to the pin again; an angkot keeps to the rest of its line, saved as points, with the same stop to get off at.
  Only while the popup with the map is still open (not on the way yet) is the attendant back at the kerb.
- **Riding in an angkot or Jeklungko** (`CONFIG.angkot`, `rideLine` in `CabRide.ts` and `GameApp.ts`): hailed
  ("Setop Angkot Jakarta S01") and boarded with P like a taxi, but **there is no map and no popup**: the
  attendant cannot say where to. It keeps to its line, pulls up at a stop every 170–280 m and stands 3.5 s
  (ngetem), and the driver lets the attendant off at a stop of their choosing, the 1st to the 4th (or where the
  street ends). P does not get them off ("Sopirnya yang nentuin turun di mana").
  With a **destination marked on the map**, the driver pulls up beside it when the line passes within 60 m
  (`near`), and the attendant pays and is let out by themselves, the pin gone when it is within 40 m. Until then
  they are not put out as long as every stop is nearer to it than the last; a line that leads away from it lets them off as usual.
  **Rp 3.500 for every stop**
  it pulled up at, the last included (`lineFare`), paid on getting out, always in full: when the money collected is short the
  rest is a **debt** (money below zero, shown as "-Rp 3.500" in red), and any money that comes in next pays it
  off first. Nothing can be bought while in debt. (A taxi or bajaj driver instead takes all there is.) The tank is always full while the attendant rides: never a detour to a pump.
- **People walking and jogging take them too** (`src/game/CabStops.ts`): they wave a free one down (taxi,
  bajaj, angkot or Jeklungko), it stops the same way, its front to them just ahead, they walk to its kerb door, ride for a while and are let out beside a pavement further on, where they walk on.
  At most 3 at a time; a cab with somebody in it, or called by somebody, stops for nobody else.
- **A blue P on the maps is a real parking lot where the attendant can work**
  (`src/geo/ParkingSpots.ts`, `isOfficial`), never just a place where vehicles stand:
  - every public parking area mapped in OSM, outline or point (not `access=private|no`);
  - the lot of a place that runs one for its customers: minimarkets and
    supermarkets, malls, markets, food halls, restaurants with a building of
    their own over 120 m², hotels, hospitals, parking buildings, and the famous
    places that are one of these (`SERVING`).

  A minimarket inside a building over 1500 m² has no lot of its own. Schools,
  offices, places of worship, police and parks have a P only if a parking area is
  mapped there. Signs keep 25 m apart. Once the streets around it are built, a lot
  where no vehicle fits loses its P. The work itself: "Working at another P", section 6.
- **A blue P right beside the star of a famous place** means it has an official parking
  area: one mapped in OSM by its grounds and not `access=private|no` (`famousMark`).
  Without one, a mall or the like still has the P of its own lot; others have none.
- **A page reload never takes away the vehicle being driven**: same model, colour,
  plate, spot and direction, at a standstill (`loans` in `LiveShift`). Vehicles
  left standing elsewhere are kept too. After a reload their own place may be
  taken, so they are not put back there: once left for 20 s and out of sight,
  the owner fetches them. Turning the screen, resizing, changing the graphics
  quality or new map tiles do not touch the vehicle either.
- **Crashes damage vehicles** (`src/game/Damage.ts`, `CONFIG.damage`). One crash =
  one hit: at least 2.2 m/s (8 km/h) lost at once against a wall, post, tree, cart or
  vehicle, 1 m/s when backing up, then 0.8 s in which nothing counts. Leaning on a wall
  with the engine running, scraping along it, people and the shore are no hits. **A vehicle
  that is driven into takes a hit too**, at the end nearer to the blow.

  | Hit | Three wheels and more | Motorbikes |
  | --- | --- | --- |
  | 2 | dent at the end that was hit, front or rear (deeper from the 6th) | |
  | 3 | | smoke from the body |
  | 4 | bonnet flies off, engine in view | |
  | 7 | smoke, darker with every hit | destroyed |
  | 10 | destroyed | |

  Without a bonnet (vans, trucks, buses) the panel under the windscreen goes; on a bajaj,
  whose engine is at the back, the rear hatch. A bicycle breaks at 7, without smoke or fire.
  Destroyed: a burst of fire, a scorched wreck in flames for 25 s, then smouldering; nobody
  can take it any more. After 20 s and out of sight the wreck is towed away and a whole
  vehicle is in its place, so no lot or street stays blocked.
  - **The attendant is in it: game over.** After 1.8 s a popup with two buttons, *Main Ulang*
    and *Menu Utama*. The money of the shift is lost and it does not count as a record; a
    page reload does not undo it.
  - **Whoever else drove it is dead** and lies beside the wreck (no blood) until it is towed;
    the vehicle there afterwards has another colour, plate and driver. A parked one was empty.
- **Everyone on foot jumps out of the way** of what the attendant drives (`pathOf` in
  `src/game/Scare.ts`): walkers, joggers, customers, drivers, cart and stall sellers in
  its path within 1 m of the bumper, at speed as far as it gets in 0.85 s. Hands
  up, then a run (5.4 m/s) to the nearer side with room; cart sellers let go of the cart and
  walk back to it afterwards. Never through walls; with no room they only start. The vehicle still cannot drive through anyone.
  Whoever it does hit at 2.5 m/s or more goes over backwards, lies there and gets up the same way as the
  attendant (`knockOver` in `Scare.ts`), then goes on; not cart sellers nor people sitting. No money, reputation or fine.
- **Other vehicles can run into the attendant** (`CONFIG.knock`). Drivers brake for them, but
  whoever steps out or cuts in too close is hit, and one in four drivers in the street
  traffic sees them too late (never bicycles, patrols, those pulling up at a stall or pump, nor
  customers at the lot).
  - **On foot**: hit at 2.5 m/s (9 km/h) or more they are thrown over, lie on their back
    for 1.6 s and get up as people do, in 2.7 s: head and shoulders first, sitting with the hands on the ground
    behind, a hand to the head, forward into a squat, then up with a step forward (`src/world/GetUp.ts`), never
    straight from lying to standing; nothing can be done meanwhile. No money, reputation or time is lost. Running into the side of a vehicle does nothing, and sitting or
    leaning they are not hit.
  - **Driving**: from 2.2 m/s it is a crash like any other: one hit for both, at the ends that
    met, and a shove along. The last hit is game over as always.
  - The driver stands still for a moment after it, never pushes on into them, and looks out from then on.
  A message names the vehicle.
- **Blood** (`CONFIG.knock.lives`): every time a vehicle runs into the attendant, on foot or in what they
  drive, takes 10%. **The tenth is the end: game over.** Crashes the attendant causes do not count.
  It does not come back during a shift, is kept through a page reload and is full again in a new shift. Shown as a
  plain bar (slightly rounded, with a shadow) in two colours, red for what is left and dark red for what is gone, **without a percentage**: below the clock card, on phones below the round map.
- **Stamina** (`CONFIG.stamina`, `src/game/Stamina.ts`): 5 minutes of running without a stop take it evenly from full to nothing, 5 minutes of
  anything else (walking, standing, sitting, riding) bring it back as evenly. At nothing the attendant only walks, with a message, until 10%
  is back (30 seconds). Only real running counts, not Shift while standing; Jeda stops it. Kept through a page reload, full in a new shift.
  Shown in the same way right below the blood bar, thinner and as wide: amber, and dark amber for what is gone.
- Damage is kept through a page reload. No fine, no change in reputation.
  Damaged models are the normal ones bent (`src/world/VehicleDamage.ts`), made when first
  needed; all smoke and fire is one draw call (`src/world/CrashEffects.ts`).
- The **speed dial** (`src/ui/Speedometer.ts`, 0–200 km/h with a red
  needle and the speed in figures; at its foot the fuel dial, E to F, with a yellow needle;
  the owner's own design, `a.jpeg`) shows for motorbikes and cars, not bicycles: bottom right
  above the parking and reputation card on computers, above the steering arrows
  on phones and tablets.
- **Petrol** (`CONFIG.fuel`): a vehicle taken has a full tank. A full one lasts 6 km
  in a car, 5 km on a motorbike, a little less with the engine running at a standstill.
  Below 15% the pump on the dial blinks and a message says so. Empty: the engine stops, it
  rolls out and can still brake, nothing more. **Isi bensin (E**, or its button on phones**)** is offered
  while standing still beside a pump (within 4.5 m of its island): 7 s from empty to full;
  E again or driving off stops it. **Price of filling up, by the number of wheels**
  (`CONFIG.fuel.price`, `fuelPrice`):

  | Wheels | Vehicles | Price |
  |---|---|---|
  | 2 | motorbikes | Rp 10.000 |
  | 3 | bajaj | Rp 11.000 |
  | 4 | cars, pickups, taxis, angkot | Rp 15.000 |
  | more than 4 | trucks and buses | Rp 25.000 |

  One price however much goes in, shown on the button and paid at the start from the money
  collected this shift; with too little money nothing is filled. After a stop with E it
  goes on without paying again, until the tank is full or the vehicle leaves the pump.
  Petrol is kept through a page reload. Bicycles and all other traffic need none.
- **Others fill up too** (`src/geo/FuelLanes.ts`, `TrafficManager.sendToPump`): motorbikes
  and cars turn off the street from the left lane, wait in line and stand 9-20 s at the
  pump. At most 3 per lane; with two islands the lane between them stays free for the
  player. They do not hoot in the line. Any vehicle near the end of its route goes on along
  another that runs through there, so none is left standing in the way. Where the map leaves no room to turn in, nobody comes.
- The owner waits meanwhile. Getting out within 2.2 m of the vehicle's place
  puts it back there; left elsewhere for 20 s, it goes back by itself once
  neither place is in view. A car's driver gets out on the right, a rider to
  the left. Numbers in `CONFIG.ride`.
- **Flashlight (O)** (`src/game/Flashlight.ts`): in the left hand, day or night,
  also while walking, sitting or leaning; points where the player looks, up to
  about 55° aside. On a bike it shines straight ahead. Off when a shift starts;
  a page reload keeps it as it was.
- **Flashlight in the face** (`src/game/Dazzle.ts`): anyone in the beam for
  0.3 s, up to 15 m away and not behind a wall, complains aloud and in a
  speech bubble, more sharply the next time (after 7-10 s). People on foot stop,
  turn and put their hands up; carts stop. Nobody in a
  parked, empty vehicle reacts. Reputation and raid risk do not change.
- **Radar** (`src/ui/MiniMap.ts`): round map in the bottom-left corner, ahead
  is up, white arrow = the attendant. The favicon (`public/favicon.png`, 10 px each way from its middle, rounded,
  white edge; `homeMark` in `src/ui/MapArt.ts`) = the main lot, where the attendant starts, also on the big
  map; **U** = north (utara); both stay on the rim when far. A blue **P** marks
  every other parking lot the attendant can work at (one per part if
  the area is long or split by a road). There too a yellow dot waits to be waved in
  and a green one is ready to pay. A red disc with a white jerrycan marks
  a filling station (OSM `amenity=fuel`) that stands in the game with its
  canopy and pumps. A green badge with a white mosque marks every masjid
  and musholla (badge a bit smaller under 200 m²); churches and temples are not
  marked and are built as plain public buildings, not as mosques. Discs mark schools
  (#80540A, white school; kindergarten to university), hospitals, clinics and
  doctors (#11C0F2, black hospital), workshops (black, white wrench; repair
  and tyre shops, or a parts shop whose name says so) and convenience stores
  (cyan #00D5E0, black shop front, white border; OSM `shop=convenience`, and the chains also
  where mapped as a supermarket), clothes shops (#590404, white T-shirt, white border;
  `shop=clothes`), shoe shops (#696407, white shoe, white border; `shop=shoes`) and barbers (grey #a3a8ad, black razor, black border;
  `shop=hairdresser`, but no beauty salons by their name: `isBarber` in `src/geo/Boutiques.ts`), these three as big as a
  filling station's jerrycan on both maps (`asFuel` in `MapArt.ts`): `markOf` in
  `src/geo/OsmParser.ts`, one per kind within 30 m. Every disc with
  a picture has a border in the colour of that picture, but the store's is white. Yellow = driver to direct, green =
  parking money to collect, red = badly parked, orange burger = open food
  stall. Reaches 70 m, 105 m while riding.
- **Peta** (button in Jeda, `src/ui/BigMap.ts`): the full map, north up, with
  street names and the same marks; drag or arrow keys to move, wheel or +/− to
  zoom, a button back to the attendant. The legend is a list to the right of the
  map, as high as the map; it scrolls by itself on a small screen. It stops at the edge of the loaded
  streets and cannot be zoomed out past them. Greyed out in the Jeda opened from the
  main menu, where no shift is on. Both maps draw with `src/ui/MapArt.ts`.
- Bottom right, top to bottom: notes, the bay card (Mobil, Motor, Antre masuk,
  Nama baik, Risiko razia; only while at the main lot, up to 7 m past its
  edges), then "Tekan ESC untuk jeda" in plain white text.
- No fullscreen game mode on a computer (phones and tablets: section 5b).
  Losing pointer lock pauses.
- Pause freezes everything: vehicles, people, clouds, the clock, and all
  sound (the audio context is suspended).

---

## 5b. As an app on phones and tablets

Only with `TOUCH`; a computer gets none of this. Code: `src/app/AppShell.ts`,
`src/app/sw.js`, `public/manifest.webmanifest`, `public/icons`.

- **Installing**: Pasang on the main menu. Android's browser asks; on an iPhone or
  iPad a popup explains the share menu, since Safari cannot be asked. Hidden
  when the browser offers neither, and in the installed game (`INSTALLED`).
  What installing does is explained in the questions of the about page, nowhere in the game.
- **Screen**: the installed game opens full screen in landscape. Played in the
  browser it stays in the browser window: starting or resuming never goes full screen. Only the
  button on the "turn your screen" notice does (Android), as the screen cannot be turned without it.
  The screen stays on while a shift is played, not in menus or Jeda.
- **Back button or gesture**: closes a popup, else pauses, resumes, or goes from
  the result to the menu. On the menu it says "Tekan sekali lagi buat keluar".
- **Offline**: the service worker serves the game's files from `parkir-app-v1`,
  each under a hash of its content. Opening the game stores the page, code and
  still pictures (about 1.5 MB); streets and people are stored when used. The installed
  game stores everything 15 s after opening (about 31 MB unpacked, not with Data Saver).
  The map works offline in every city whose map was downloaded once;
  elsewhere it needs a connection.
- **Always the newest game**: every opening (and every return to the game) looks for a new
  version, downloads only the changed files, deletes the outdated ones and opens the main menu again
  from the new ones, within seconds. Never during a shift or with a popup open: then it waits for the
  main menu. The player's save, settings and downloaded maps are not touched, and what has not
  changed is kept, so offline play works and nothing is downloaded twice. Memory needs no clearing
  between games: it stays level (measured over 7 games in a row).
- If the phone takes the graphics away in the background, the page reloads and
  the shift resumes.
- The service worker exists only in a build: test with `npm run build` and
  `npm run preview`. A new file in `public` that is not part of the game goes in `SKIP`
  in `scripts/build-sw.mjs`.

---

## 6. The main lot: parking rules

Vehicle flow (`VehicleStatus`): arriving → queued → waiting (needs directing)
→ assigned → entering → parking → parked → customer away at the shop →
customer-returning → awaiting-payment → departing → leaving → exited.

- New customers come every **5.5–10.5 s** (first after 2 s), at most **3**
  waiting in line, always appearing out of the player's view 75–165 m up the
  street.
- The attendant directs a waiting vehicle to a free bay of its kind (car or
  motorbike). With no bay free, E sends it away ("Penuh: suruh cari parkir
  lain"; reputation −1).
- Drivers park with their own skill; the result is checked by
  `ParkingValidator` (inside the lines, straight, not touching others).
  Misparked: E asks them to re-park.
- Customers walk to the shop and stay **14–34 s**, then come back and wait to
  pay for only **10 s**: not collected by then, they drive off without paying
  ("… pergi nggak bayar": reputation −4, risk +10).
- Patience while waiting to be directed: per vehicle type (below). Running out
  means an angry exit.

### Free parking (attendant away)

When the attendant is **more than 7 m past the lot's edges**, the lot is free
parking: the timer and reputation are hidden, drivers find their own bay,
re-park themselves after 3 s and leave without paying. Drivers remark on it
("Wah, parkir gratis nih, lumayan banget!"). Coming back puts the attendant on
duty again, silently.

### Working at another P

Every other blue P works like the main lot, without its clock, reputation or raid
risk (`src/game/AreaParking.ts`, bays and ways in by `src/game/PostPlan.ts`):

- Bays: up to 28 in a mapped parking area, those a vehicle can drive into from
  the street first; up to 4 for cars and 3 for motorbikes in front of a place. A
  bay never blocks a street, a pavement, a stall or the way into another bay, and
  other parked vehicles keep off them.
- With the attendant within 30 m of a bay a vehicle drives up every **6–12 s** (up to
  90 m: 14–34 s), at most 2 at a time, always from out of view. It waits in the
  street (yellow dot); **E waves it in** ("Suruh {x} parkir"). After **14 s**, or with nobody
  within 25 m, it goes in by itself.
- The driver walks to the door of the place, stays **14–34 s**, comes back and
  waits **10 s** to pay (green dot, "Tagih"), then backs out and drives off, paid or not.
- Within 14 m of a bay (`CONFIG.posts.reach`) the parking card shows this P's free and
  taken bays and the queue. The money counts towards the target.
- Where nobody looks, vehicles also just come and go. In lots that are not
  public they only stand: no P, nothing to collect.

---

## 7. Price definitions

### 7.1 Parking fees (main lot, rupiah)

Every model has its own fee in `src/game/Fleet.ts`; by group:

| Vehicles | Fee |
|---|---|
| Bicycles | 1.000 |
| Motorbikes | 2.000 |
| Small hatchbacks (Bria, Agia, Ayli) and Air EW | 4.000 |
| MPVs, minibuses, small pickups, compact cars, taxis | 5.000 |
| SUVs, crossovers, Inova, Ekspander, sedan | 6.000 |
| Fortuna, Pajera, CR-W | 7.000 |

The Bluberd taxis (blue, white, black) park like any other car in the main lot; in other
parking areas they stand among the public transport (section 5), and pay the same.

Traffic-only vehicles (angkot, bajaj, trucks, buses, police, army, and the
pickups longer than a bay) never use the lot. Trucks, buses and patrols have
fee 0.

### 7.2 Street rate (food stalls and the other Ps)

The vehicle's own fee; when that is 0 (trucks and the like): **Rp 2.000** for
a motorbike, **Rp 5.000** for a car.

### 7.3 Tips

Tip = round to Rp 500 of `max(0, service − 0.45) × 2.000`, halved for
motorbikes. `service` (0..1) at the lot = 60% parking quality + 40%
promptness; at stalls and other areas a random 0.5–0.8.

### 7.4 Food prices (hard-coded, rupiah, `src/game/VendorTypes.ts` `menu`)

| Trade | Item | Price |
|---|---|---|
| Tukang Bakso | Bakso Malang | 15.000 |
| Tukang Sayur | Seikat Bayam | 5.000 |
| Tukang Siomay | Siomay | 15.000 |
| Tukang Mie Ayam | Mie Ayam | 15.000 |
| Tukang Gorengan | Gorengan 5 biji | 10.000 |
| Tukang Sate | Sate Ayam 10 tusuk | 25.000 |
| Tukang Nasi Goreng | Nasi Goreng | 18.000 |
| Tukang Bubur Ayam | Bubur Ayam | 15.000 |
| Tukang Roti Keliling | Roti Manis | 8.000 |
| Tukang Tahu Bulat | Tahu Bulat 10 biji | 5.000 |
| Tukang Cilok | Cilok | 5.000 |
| Tukang Es Krim | Es Krim | 5.000 |
| Tukang Buah | Potongan Buah | 7.000 |
| Tukang Batagor | Batagor | 15.000 |
| Tukang Gas LPG | Gas LPG 3 kg | 22.000 |
| Tukang Air Galon | Air Galon Isi Ulang | 7.000 |
| Tukang Ketoprak | Ketoprak | 15.000 |
| Tukang Martabak | Martabak Manis | 35.000 |
| Tukang Tahu Tempe | Tahu Tempe | 5.000 |
| Tukang Jamu | Jamu Kunyit Asam | 5.000 |
| Tukang Cendol / Dawet | Es Cendol | 8.000 |
| Tukang Es Kelapa | Es Kelapa Muda | 12.000 |
| Tukang Telur Gulung | Telur Gulung 5 tusuk | 5.000 |
| Tukang Pempek | Pempek | 15.000 |
| Tukang Mainan Anak | Balon Mainan | 5.000 |
| Tukang Ikan | Ikan Nila 1 kg | 35.000 |
| Tukang Jagung Rebus | Jagung Rebus | 7.000 |
| Tukang Kerupuk | Kerupuk Sebungkus | 5.000 |
| Tukang Rongsok, Tukang Sol Sepatu | nothing for sale | – |

### 7.5 Buying food

- Within about 2.4 m of a vendor or their cart, or of an open stall's seller,
  P shows **"Beli <nama makanan> seharga <harga>"**.
- The price is taken from the money collected this shift (revenue). With too
  little money: "Uangnya kurang: perlu Rp …, baru ada Rp …" and nothing is
  bought.
- 1.5 s before the next purchase is offered.
- After a sale the seller stops for 3 s, turns to the attendant, waves and
  says "Terima kasih sudah beli" (aloud and in a speech bubble).

### 7.6 Minimarkets and warung counters

**P** opens the shelf ("Belanja di Minimarket" / "Belanja di Warung") within 1.8 m of:

- anywhere inside a minimarket to walk into (below);
- the shop front of any other minimarket on the street (the ones with the cyan mark on
  the maps, `Building.store`); not of one inside a mall, station or other building
  with a design of its own;
- a warung counter: open shop-house fronts may have one (glass snack case, poster,
  price board, jars of crackers) and stacked drink crates, both solid. They stand clear of the doors behind them.

**Minimarkets to walk into** (`walkInMarts` in `src/geo/ParkingSpots.ts`, `src/world/Mart.ts`,
`src/sim/Mart.ts`): every minimarket with an official parking lot, its own or a blue P within
25 m, and the one at the main lot. Not one in a building over 8 floors or 1500 m², or with a
design of its own.

- On both maps they have the same cyan mark 1.5 times as large (`BIG_MARK`), with a row in the legend.
- It has a glass door of two leaves, shut until opened (see "Buildings are solid"). The room is cut out of the solid building, up to three shop units wide
  and 9 m deep: wall shelves, islands, coolers, lamps (it glows after dark) and a till with a
  cashier, a man or a woman (`Human`, only within 55 m), in the two
  colours of the shop (`MINIMARKET`: shirt in the first, collar and sleeves in the second;
  `cashierLook`) and long black trousers. They have voices of their own (`TILL` in `SmallTalk.ts`):
  a welcome when the attendant comes in, a question to whoever pays and thanks after, said
  aloud only with the attendant inside or within 7 m. After dark two of the real lights hang in
  the shop within 16 m, so that people in it are lit: one over the till, the other in the middle, or close to the attendant once they are inside, on their floor. Where the building leaves
  no room for this it stays an ordinary front, still with the large mark.
- The attendant walks in; the camera stays under the ceiling.
- Everybody else goes in too, by the same round (`MartVisit`): in at the door, along one or more
  shelves reaching for goods (pose `pick`), with something in the left hand to the till, one at a
  time, 3.2 s paying across from the cashier, and out with a carrier bag (`Shopping.ts`). Whoever
  is called away before the shelves buys nothing. 30% of passers-by, walking or jogging,
  who come within 16 m, for 8–33 s at the shelves, then not again for 50–140 s;
  drivers parked at its lot (60% at a mapped parking area within 40 m); customers of the main
  lot. Those stay in view until they come out.
- No vehicle, bay, post or parked bike stands in front of the door (`inDoorway`).

**Clothes and shoe shops to walk into** (`walkInShops` in `src/world/ShopList.ts`,
`src/world/Shop.ts`, `src/sim/Storeys.ts`): **every clothes or shoe shop on the map has a door one can go in by**, the same as
a minimarket for everyone: the attendant, passers-by, drivers parked close by. There is never a mark or a shop sign
of the two without one (a test goes through all of them in the five cities). The same holds for **barbers**, described after them.

- It is in its own building (`Building.boutique`: the building's own tag, or a shop mapped within 9 m, named or
  not; on open ground a small shop is built for it).
- Where no room fits there (a mall, a tower over 8 floors or flats, a famous place, a walk-in minimarket), it is in
  the nearest ordinary building without a name that can take it, within 300 m (so does a shoe shop in the same building as a clothes shop, or the other way round; a barber goes upstairs, see below), shops before homes; the shops
  of one kind in one mall share it. The map mark (clothes, shoes, barber) is where the door is (`shopEntry`).
- In a building with several fronts or a long row, the door is the one near where the shop is mapped. What the stretch next door had put in the doorway (a bush, a bike) is taken away (`inWay`).
- The street in front is looked for over the edges of the map tile too (`MapData.town`), so a shop at the edge of a tile keeps its door.
- **One ruko is wide enough**: a front of 3.2 m. Below 4.2 m inside there is one till with the door beside it, one cashier and no upstairs; a wider front is taken first.
- The signs picked at random for shops without a name (`SIGNS` in `Textures.ts`) are never of a kind people walk into: no barber, clothes or shoes there.
- **Sale boards** (`sales` in `Shop.ts`, `src/world/SaleArt.ts`) hang on two cords from the ceiling on every floor, printed
  on both sides: over the tables, where nobody walks under them, and in the two windows beside the door. Four looks (red,
  yellow, white, black) with SALE, BIG SALE, DISCOUNT, SPECIAL SALE (10–50%) or DISCOUNT UP TO, DISKON
  HINGGA, SALE UP TO, HEMAT HINGGA (15–70%), each board a percentage of its own in steps of five.
- The building is drawn with shop fronts, whatever it is, and the room's front carries the
  shop's own sign: **BUTIK & FASHION** or **TOKO SEPATU**, in the colours of the map mark.
- The door is between two tills, one on each side, a cashier at each: a man in navy
  and a woman in maroon, both with white collar and sleeves, always these colours
  (`SHOP_CASHIERS`). The nearer one greets the attendant; each serves and thanks whoever
  pays at their till. The room is up to the whole front wide (two tills from 4.2 m) and 11 m deep.
- The goods come in five colours each; neighbouring goods differ in colour.
  - T-shirts and trousers lie folded in piles of 4 to 6, one colour to a pile, each a little askew
    on the one below: the folded front on top, the layered folds round the sides.
  - Caps are modelled: a rounded crown with a button on top and a curved brim in front, its sides
    bent down; sand, navy, red, black, olive (`CAPS`).
  - Shoes are modelled sneakers: a cream sole, the upper a rounded tube curving down from the
    collar to the toe, white leather with suede in the colour on the toe cap, round the heel and
    along the laces, and the dark opening of the collar; grey, navy, red, green, brown
    (`src/world/Sneaker.ts`). The same sneaker, finer and closed underneath, with a material for
    each part (sole, leather, suede, laces, collar), is in `models/shoes/sneaker-<colour>.glb`
    (`npm run shoes`).
  - The pictures of the folded clothes (`public/goods/<kind>.webp`) are built by
    `scripts/build-goods.py` from product sheets of five views on white (front, back, left,
    right, top): cut out, coloured, one row per colour; the sizes of the goods are in `ITEM` and
    `LAID` in `Shop.ts`.
- Clothes shop: shelves along the walls and tables in the middle (plain ones for piles, of two
  steps for caps). Seen from the door:
  T-shirts on the left, caps in the middle, trousers on the right; the back wall is split in three
  the same way; of three or more tables the outer ones hold T-shirts (left) and trousers (right),
  the rest caps. Shoe shop: the same shelves and tables with shoes in pairs, side on, toes toward
  the door.
  Neither has the other's goods. Shoppers go round as in a minimarket (`MartVisit`) and pay at whichever till is free;
  there is nothing to eat, so **P** opens no shelf of food.
- **P anywhere in a clothes shop, on any floor, is "Beli baju"** (`buyClothes` in `GameApp`, `src/ui/WardrobeDialog.ts`),
  before anything else P could do there: a popup with the money there is, the price and two tabs. The street stands still meanwhile.
  **Beli** (or Enter) pays from the money collected and puts it on at once; without enough money it is off and the popup says how much is short.
  What they have already shows **Sudah punya** instead of a price and **Pakai** instead of Beli: putting it on again is free.
  - **Fulset** (opened first): every whole outfit but the one worn (`shopOutfits`), in the same pager as on the
    start screen (`price` in `src/game/Character.ts`): the uniforms (Satpol BB, Satpum, Dinas
    Berhubungan, Tantara; detector and baton) **Rp 250.000** each, the costumes (Pemudi Oranye, FDR, GRID JAYA; flag)
    **Rp 300.000** each, the vests (lightstick) **Rp 100.000** each, marked **Diskon 50%**.
    With some of its pieces bought one by one before, an outfit costs its price less those pieces, never below 0, plus **Rp 15.000** (`outfitPrice`):
    Pemudi Oranye with its hat is 300 - 60 + 15 = **Rp 255.000**. Pieces that came with another whole outfit take nothing off, nor does the
    vest without its hat that a game began in, except for that same vest.
  - **Batangan** (`src/ui/MixPicker.ts`): Topi (or none), Baju, Celana, Sepatu and Senjata chosen one by one from all outfits, beginning
    with what is worn; arrows on both sides of each, arrow keys too. `PIECES` has them with their prices, each once: what looks the same in
    several outfits is listed under the first (`SAME`). In the order Topi / Baju / Celana / Sepatu / Senjata: of a vest 25 / 50 / 50 / 25 / 20 thousand,
    of a uniform 50 / 110 / 60 / 45 / 35 (detector and baton are two tools, 35 each), of a costume 60 / 140 / 70 / 50 / 40, on a green card; an outfit in pieces always costs more than the set. Only the pieces they do not have
    are paid for. Of no outfit, only here (`EXTRA` in `Character.ts`): shorts in jeans, ivory and green camo (all shorts **Rp 50.000**), boots in
    black and khaki (**Rp 50.000**), and high canvas shoes, "Convirse", in black and red (**Rp 45.000**). The text of those they have, and of no hat, is grey and see-through, the arrows still work. The figure in the popup is a pile of pictures, `public/avatars/part-<part>-<id>.webp`, drawn by `npm run avatars`.
  - On the street such a figure is put together from the models of the outfits (`src/world/Mix.ts`): the head and arms come with the shirt, and so do its
    lettering and badges; bare legs come with the shorts. What is hidden is drawn in: the leg inside a high shoe, a high shoe inside long trousers. The models must keep shirt, trousers and shoes as loose pieces on the same skeleton.
  - What is worn is saved as the character's outfit (`outfit`, or `mix` for pieces of several), and the clothes they have as two lists in the saved game:
    `fullAttire`, ids of whole outfits, and `separateOutfit`, `<part>:<id>` of single pieces; with every piece of an outfit they have the outfit. A new game begins with only the vest chosen for it, and its hat only when that is on.
- **Fitting room** (`booth` in `planShop`, `fittingRoom` in `Shop.ts`, `Mart.booths`): in every clothes shop, on every floor, in the corner at the back
  away from the stairs: boards, a mirror, hooks, a red curtain a hand's breadth off the floor and **KAMAR PAS** over it. It is solid; the curtain is drawn by `ShopDoors`.
  After clothes are bought, or put on again, in the popup a **scene** follows (`leaveBooth` in `src/game/ShopScene.ts`): the curtain opens, the attendant steps out in the new
  clothes, looks at them from both sides, and the curtain closes. It waits behind the curtain until the model of the clothes has arrived, 4 s at the most. Batal: no scene.
- **Scenes in a shop** (`lead` and `playScene` in `GameApp`): about 3 s in which the attendant is led and the camera looks on from where the face is seen; the street goes on,
  the keys do nothing but P, which ends it at once. A game saved meanwhile puts them at the end of it.
- **P anywhere in a shoe shop, on any floor, is "Beli sepatu"**: the same popup, paid, worn, saved and free again in the same way, but
  without tabs. It has every pair of `PIECES.shoes` but the one worn (`shopShoes`), at the prices of Batangan, in the pager of Fulset
  (`Pager` in `src/ui/OutfitPager.ts`); all else they wear stays on, except that a uniform is then pieces, with only the detector. The
  pictures are of the shoes on the feet from close by, `public/avatars/shoes-<id>.webp` (`npm run avatars`). Shoes stay for sale in Batangan too.
- **Barbershop** (`planBarber` in `Shop.ts`; kind `barber`): the same door, walls and choice of building, under the sign **BARBERSHOP** (white on
  black) with a striped pole beside the door, its stripes cut in the mesh (`poleStripes`), never a grid of cells or a texture, so that their edges stay sharp. Only the ground floor: mirrors with lamps along both side walls, and in a wide room in rows back to back
  in the middle, a chair before each, and a bench to wait on (in one of one ruko mirrors along one wall, and no bench). **No till and no cashier**: only the barber,
  always the same man, whom one pays at the chair. **He waits just inside the door** (`greet` in `Mart.cashiers`), beside the way in, turns to whoever comes in and greets them there;
  when they sit down he walks to the chair (`barberGoes`), the popup waits for him, and once they have left the chair he goes back. Upstairs, over a clothes shop, he stays at the chair. The bubble calls him **Barber Master** in both languages; the welcome is **"Welcome get you fresh haircut"** (`TILL.haircut`),
  in English in both. He wears a plain black T-shirt, black sunglasses, and tattoos down both arms to the backs of the hands. He has no file of his own: `src/world/Barber.ts` puts him together
  from the head of `cashierMan` and the body of `mc-grid-jaya`, when the first barbershop comes near. No goods, no sale boards, and no shoppers go round in it.
- **A barber and a clothes (or shoe) shop mapped in the same building** (`Building.upstairs`, `ShopRoom.upper`): clothes on the ground floor, the
  barber on the floor above, up the stairs, and no more floors. Both keep their mark where each is mapped; the front has a sign for each, and the door
  says "Masuk toko baju & barbershop". What P does goes by the floor one is on (`kindAt` in `Storeys.ts`), and so does who greets. A building
  tagged with one floor, or without room for stairs, has no second shop: its barber moves to a building near by, as above.
  Two such buildings are on the map, both in South Jakarta.
- **P anywhere in a barbershop is "Potong rambut"**: the popup of the shoe shop, but showing **only the head** (`public/avatars/hair-<id>.webp`,
  `npm run avatars hair`). `HAIRCUTS` in `Character.ts`: Afro Cut, Dreadlocks, Pompadour, Man Bun and Modern Mullet **Rp 40.000**; Buzz Cut,
  Low Taper Fade, Two Block, Comma Hair, Mohawk and Bald **Rp 35.000**. All but the one worn are offered (`shopHaircuts`).
  - **Nine hair colours** (`HAIR_COLOURS`), dots above the picture: Natural Black (the default), Dark Brown, Medium Brown, Light Brown, Ash Brown, Blonde, Platinum Blonde, Grey, Silver. A colour costs
    nothing extra, it comes with the cut; the cut they have is on offer too in another colour. Bald has none. Every cut has a picture in every colour (`hair-<id>--<colour>.webp`, black without the ending).
    Saved as `hairColor`.
  - **First they sit down** in the chair the barber works at (`Mart.chairs`), on the floor they are on; the popup opens only once they are fully seated and the barber is there. All of it is
    one movement without a jump (`ChairSit` in `src/sim/BarberChair.ts`, measures of the chair in `SEAT`): they walk from where they stand round whatever is in the way (`wayThrough` in `IndoorPath.ts`),
    past the armrest to the front of the chair, turn round foot by foot, step back, lean forward, lower the hips with both hands on the armrests, slide back against the backrest; the chair goes up and
    the footrest slides out under the feet. They breathe, blink (`Lids.ts`) and look about while the popup is open, though the street stands still. With a haircut or without, it goes the same way back:
    chair down, feet on the floor, forward, up with the hands on the armrests, a step and a turn, and beside the chair they have the keys again.
  - Keys do nothing meanwhile, P neither. `Human.poise` puts any figure in these poses: feet and hands by inverse kinematics, the hips by how deep the back is (`backOf`), so every build fits. **A foot on the floor never slides.**
  - Only the barber's own chair moves (`BarberChair.ts` in `world`, `ShopDoors`); the others stand low with the footrest in.
  - **Passers-by have their hair cut too** (`src/sim/BarberVisit.ts`): adults without a headscarf, bag or stick (`wantsCut`), on the ground floor, one at a time, in the same chair by the same movement. The attendant goes
    first: nobody starts within 18 m of them, and whoever sits there gets up once they are within 13 m of the door; until the chair is free P says so.
  - A haircut is a service: paid every time, never "Sudah punya". The hat comes off for it so that it shows, and the popup's notice says so.
  - It is saved as `hairStyle` (`'none'` = the hair of the model, the default) and stays through other clothes and timed shifts; a new casual game begins with none.
  - `src/world/Hair.ts` makes the hair in code: the model's own hair, which hangs together with nothing else of it, is taken off whole (`shave`, model name
    `<model>@<haircut>`), a **round skull** (`scalp`) from the forehead to the nape fades into the skin of face and neck, and the new hair is
    put on it, on the head bone (`hairOn`). The head is round from every side under every cut, Bald most of all; the ears stay as the model has them. Under a hat it is pressed flat, so none comes through. A new haircut needs a row in `HAIRCUTS`, its
    shape in `CUTS` and its picture; keep the eyes free (a test checks it).
  - **Hair looks like hair, never like a helmet**: long hair is locks of cards with single strands on them (`src/world/HairArt.ts`, sheet drawn in code), short hair and fades are layers of stubble
    (`shortMaterial`), dreadlocks are ropes. Light runs along the strands. The smaller sizes of the strand sheet are made so that hair stays as dense from afar.
  - Detail goes by size on screen and by the texture share of the preset (`detail`): fewer, wider locks and fewer layers, never a thinner head of hair. No preset value is changed for it.
  - Loose hair lags a little behind when they start, stop, turn or jump (`src/sim/HairSwing.ts`, at most 3.2 cm), held at the root; short hair does not move. This is for the attendant's haircuts only.
- A building of more floors has a flight of stairs along the left-hand wall (seen from the door) from the
  racks to a landing at the back, one flight to each floor, all in one well, no steeper than
  1 m up per 1.15 m along. Every floor above is laid out as the ground floor without the tills
  and cashiers: the same racks and islands, a wall with windows at the front, a rail round
  the well. Where the room is too shallow for the flight there is no upstairs.
- The attendant steps onto a flight only at its ends: at the foot to go up, at the head to go
  down; along its sides is a handrail, and under it is no way through. Upstairs the front is a
  wall. The camera follows them up and stays under the ceiling of their floor.
- Shoppers stay on the ground floor.

The shelf (`src/ui/ShopDialog.ts`) is a grid of all goods with picture, name and price.
A tap puts one more in the basket (at most 9 of each), − takes one out; several goods go
together. The total runs along; **Bayar** pays for all at once from the money collected
this shift and is off while the basket is empty or costs more than there is. The game
stands still meanwhile; ×, Esc or a click outside buys nothing. The keeper says thanks.

Snacks, drinks and cigarettes (`src/game/ShopGoods.ts`), the same everywhere, with the game's own names:

| Item | Price |
|---|---|
| Indomia goreng, Mi Sedep soto | Rp 3.500 |
| Teh Botul dingin, Kopi Kapal Epi seduh | Rp 5.000 |
| Aque 600 ml | Rp 4.000 |
| Pocori Swet | Rp 8.000 |
| Ultra Milik coklat | Rp 7.000 |
| Chitoto | Rp 12.000 |
| Bengbang | Rp 2.500 |
| Tango-o wafer | Rp 3.000 |
| Silverquin | Rp 15.000 |
| Rokok Suryo (1 bks) | Rp 28.000 |
| Malboro (1 bks) | Rp 39.000 |
| Gudang Garem (1 bks) | Rp 43.000 |
| Essi (1 bks) | Rp 29.000 |

**Eating and drinking** (`src/sim/Meal.ts` the course of a meal, `src/world/Eater.ts` the body, `src/world/Foods.ts` the
food, `src/world/Rig.ts` the fingers, jaw, lips, cheeks and throat): only the attendant, and it is only to be seen: no
blood, stamina or money comes of it.

- Two ways of eating and one of drinking; foods differ only in shape and colour. **In both hands**, bitten off (bread, martabak,
  fried snacks, ice cream, cracker, corn, satay, egg rolls, bars, crisps); **with a spoon** out of a bowl held in the left hand
  (meatballs, noodles, rice, porridge, siomay, batagor, ketoprak, pempek, cilok, tahu bulat, fruit); **a bottle or cup** in
  the right hand.
- Bought from a seller, it is taken from them and eaten at once. From a shelf (minimarket, warung), it goes into the pocket and the
  first thing is eaten at once; the rest with **F**, or the bowl button left of the right-hand buttons on phones, there only while
  there is something to eat. F while eating puts the food away. Nothing else can be bought to eat, or smoked, before it is finished.
- Each mouthful: look at the food, bring it up, the mouth opens **before** it arrives, bite, the hands go down, chew,
  swallow; only then the next. Bites stay bitten off, bowls and bottles get emptier. At the end the rest goes behind the hip.
- Standing, walking, sitting or leaning. Running, a gesture, the whistle or a vehicle only interrupt it; it goes on afterwards.
  Being knocked down, swimming or a new shift ends it. The flashlight is away while both hands are needed.
- Raw noodles, vegetables, gas, water gallons, tempeh, balloons and fish are bought but not eaten.
- What is in the pocket is kept through a page reload; the food in the hand is not.

**Smoking** (`src/game/Smoking.ts`, `CONFIG.smoke`): a pack is 16 cigarettes, one is finished in 4 presses of
**I** (a puff each, 1.7 s), or of the cigarette button at the top left of the right-hand buttons on phones. That button, and the
line with the I key below the blood bar on a computer, are there only while the attendant has cigarettes, and show how
many. The hand comes up to the mouth, the cigarette glows and gets shorter, smoke is blown out. Standing,
walking, sitting or leaning; not while driving or lying on the ground. It changes nothing else. What is left is kept
through a page reload and gone with a new shift.

---

## 8. Shift goal, reputation and risk

| Setting | Value |
|---|---|
| Shift length | chosen: 5 / 10 / 15 / 30 min or no timer (clock 08:00–17:00, "Senin"; without a timer the day passes as over 30 min) |
| Revenue targets | A ladder of 6 per shift length (below); **no timer: no target** (HUD "Target tidak ada", no bonus; the money never decides the result) |
| Bonus for reaching it | 20% of the target |
| Starting reputation | 50 (range 0–100) |

Without a timer ("Tanpa batas/bermain santai") the card with the bays, Nama baik and
Risiko razia is not shown, at the main lot or any other P (`#hud.casual`). Both still count,
and Jeda shows them.

Reputation changes: good park +2, perfect park +3, misparked −2, paid +2,
sent away −1, left unpaid −4, angry exit −6.

Risk (0–100): angry exit +26, unpaid +10, misparked +4, falls 0.25 per second
on duty. **At 100 the lot is raided** and the shift ends.

Targets come one at a time: the next is set only when the one before is
reached (HUD "Target 2/6 Rp 30.000", a fanfare and a note at each). The sixth
is always the fifth + Rp 30.000 (`CONFIG.targets`):

| Shift | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| 5 min | 25.000 | 30.000 | 35.000 | 40.000 | 50.000 | 80.000 |
| 10 min | 30.000 | 35.000 | 40.000 | 50.000 | 60.000 | 90.000 |
| 15 min | 35.000 | 40.000 | 45.000 | 55.000 | 65.000 | 95.000 |
| 30 min | 45.000 | 55.000 | 65.000 | 75.000 | 85.000 | 115.000 |

Bonus at the end: 20% of the highest target reached. Rating: 3 stars with 5
or more targets, 2 with 2–4, else 1; a raid always gives 1. Titles: "Semua
target tercapai!", "N dari 6 target tercapai", or "Jamnya habis" with none.
The play sky follows the device clock; the menu shows the game cover.
Without a timer ("Jaga selesai"): 3 stars with no incidents, 2 with up to 2,
else 1; a raid gives 1.

---

## 9. Street life

### Traffic
- **The protocol roads have medium traffic at any hour** (`src/geo/Protocol.ts`, by their names on the map: Sudirman,
  Thamrin, Gatot Subroto, Rasuna Said, Medan Merdeka, Gajah Mada, S. Parman and so on). Each lane is a route of its own; on
  top of the ordinary traffic `CONFIG.traffic.protocol` puts so many vehicles on each kilometre of lane near the attendant,
  up to a limit. Who stops for passengers keeps to the lane by the kerb. At the end of a stretch they go over into
  the next. A lane stays on the asphalt where the road narrows, and ends before a building mapped across it (`within`, `clearOf`). Cars further off are drawn light, like those of the highways (`HighwayCars`). The street in front of the
  main parking lot is left out.
- About 13 vehicles at once (55% motorbikes) on real OSM streets, driving on the **left**, keeping
  gaps, slowing in curves, overtaking anything standing at the kerb.
- Cars and people **only appear and disappear out of the player's view**
  (`DynamicWorld.canVanish`: outside the camera view with a margin, or beyond
  `SEE + 10` m).
- **Police and army** come by at irregular times (first after 30–120 s, then
  every 40–280 s): 60% police (patrol SUV with light bar, or 1–2 police
  motorbikes), otherwise an army jeep with one or two troop trucks in a column.
  Foot patrols (2 police or 2–3 soldiers) every 60–320 s for 70–180 s.

### The fleet
- 22 motorbikes and bicycles, 38 cars, vans and pickups, and 22 trucks and
  buses, each drawn after a real model sold in Indonesia, plus public
  transport and the courier, police and army versions. **Names are always
  altered.**
- **Public transport** has black on yellow number plates (`yellowPlate`):
  - *Taksi Bluberd*: a Vius saloon in blue, white or black, with the firm's
    bird and name on the doors and a domed roof sign, lit after dark. The only
    one that parks, in the lot, in the other areas and at food stalls.
  - *Angkot Jakarta* (plain orange) and *Angkot Jeklungko* (white over blue, roof sign, side door open on
    the kerb side onto a real cabin). Each carries the **code of its line** (`src/game/AngkotRoutes.ts`, 189
    lines from the lists in `aaa/`: Mikrolet M.., KWK B/S/T/U.., Jeklungko JAK..) on a board low on both flanks,
    on the back and behind the windscreen: black on white on an angkot, white on blue on a Jeklungko
    (`codeMat` in `VehicleFactory.ts`, one small picture per code, made when first seen). In the traffic of a part
    of the city (Jakarta Pusat, Utara, Barat, Selatan, Timur) only the lines of that part run, **a little more
    often** than other public transport (`CONFIG.angkot.share`: 14% of new traffic, half of each kind), and they
    run their streets **back and forth**: at the end of one they turn round into the lane the other way.
  - *Bajaj*: blue three-wheeler with an open cabin and its driver at the
    handlebars, at most 9 m/s, sounding like a scooter (`trike`,
    `src/world/BajajModel.ts`).
  - Angkot and bajaj are only ever **driving on the road**: `trafficOnly`
    keeps them out of every bay, `noStop` from pulling up at food stalls.
- **Size** (`src/game/Fleet.ts`): length, width, height, wheelbase and front
  overhang in millimetres, from the maker's published figures where there are
  any. The body used for collisions is the same size as the one drawn.
- **Shape** (`src/world/FleetShapes.ts` for four wheels and up, `BIKE_SHAPES`
  in `src/world/BikeModel.ts` for two): bonnet, screen and roof lines, window
  pillars, grille, lamps, tail lamps, cladding, rims, cargo body.
- **To add a model**: a row in `Fleet.ts`, a shape under the same key, its
  altered maker and model name as `badge` (painted into the lettering atlas by
  itself). Keep it under about 11,000 triangles and look at it from the front,
  side and back before calling it done.
- **Bays**: `roomFor()` decides. Cars marked long (Inova, Zeniks, Fortuna,
  CR-W, Pajera) only get angled and parallel bays. Anything longer than a bay
  is traffic only.
- **Roads**: trucks and buses appear only on streets of their class or faster
  (`minRoad`). Bicycles ride at 3.6–4.6 m/s and make no engine sound.
- **Never a deadlock**: a car left with its nose more than 0.3 m out of the bay
  keeps the aisle reserved until it is corrected; overtaking needs a free lane,
  nothing oncoming and a gap to come back into. `npm test` fails if any car
  stands still for more than 100 s.

### People
- About 19 pedestrians, 15% joggers, natural walk and run cycles, keeping left
  and giving way. Now and then one who walks jogs for a bit, and a jogger walks to catch breath (`gait`).
- They **keep going forward**. Their route is laid round poles, signs and
  planters beforehand (`around`), at the end of a block they go on to the
  pavement that best continues their way, and nobody walks back over where they
  just came along (`trail`). Only a real dead end in the player's view makes
  someone turn; out of view they go on elsewhere. The car park is no shortcut.
- They **steer round poles and trees** seen ahead (2.2 m, joggers 3.2 m),
  passing on the nearer side.
- They sit on benches and stools now and then (35% chance every 1.5 s near a
  free seat, for 10–30 s); some start seated.
- Wet footprints for 3 s after walking through water; splashes and ripples
  while in it.

### Vendors
- 30 trades (bakso, sate, nasi goreng, jamu, …), each with its own
  Indonesian-style cart (gerobak) and hawker calls every 2–6 s, aloud and as
  a speech bubble, with the sound of the trade (bell, bowl, bamboo block…).
- Carts: every trade has **its own gerobak**, built for what it sells, never one
  cabinet with another sign: sate in a Madurese boat, mie ayam in varnished
  teak, roti in a tall glass box, kerupuk in painted tins, gas in an iron rack
  on motorbike wheels, and so on (`DESIGNS` in `src/world/VendorCart.ts`).
- Every part has a real surface (`src/world/CartSkin.ts`): flaking painted
  boards, timber grain, tread plate, brushed aluminium, tarpaulin, zinc sheet,
  woven bamboo, rust, soot. No plain flat colours, nothing floating.
- Hand-painted panels with batik border, picture of the food and the real menu
  price (`src/world/CartArt.ts`); invented names only.

Cart vendors follow lines worked out beforehand (`src/sim/CartRoute.ts`), which
pass every pole, tree, bin, wall and fence with room for the cart, corners
rounded off. On the line they only go forward or stand still: never add steering
forces or push a cart out of things, that is what made them stutter. They wait
for the attendant, cars and other carts in front (at least 0.8 s, no quick
stop-and-go), slow down for passers-by, and stop for buyers every 45–115 m. At a
dead end, or after 5 s behind something that stays, the vendor walks round and
turns the cart on the spot. Lines beyond 110 m are planned a few per frame.

### Food stalls
- Standing stalls sell what the walking vendors sell (`STALL_TYPES`: 22 trades
  with something to eat or drink on the spot), with that trade's cart, sign,
  item and price. Never one fixed name: within a neighbourhood no trade comes
  back before all have had a turn (`stallTrades`), and a place keeps its trade.
- 60% of street stalls are open with a seller; the rest show a **TUTUP**
  board.
- 60% of **open** street stalls have a dine-in table with 2–4 plastic stools;
  a closed (TUTUP) stall never shows one.

### Cars at food stalls
- A passing car or motorbike with the stall on its kerb side stops there with
  a chance of 30% (motorbikes 38%), at most 2 per stall.
- 1–2 people get out: they sit at the table and eat for 40–85 s, or buy at the
  cart for 12–26 s, then drive off when the lane behind is clear.
- While stopped, E collects the parking money (street rate). A driver who sees
  the attendant within 9 m when leaving waits up to 10 s to pay.

### Other parking areas (OSM `amenity=parking`)
- Every mapped parking area (except the main lot) is filled with painted bays
  (2.7×5 m, 30% for motorbikes) inside its real outline: along both sides of the
  service lanes mapped through it, square to them, and in rows with 6 m aisles
  where no lane comes near. Never on a lane, a wall, a landmark's ground, or a
  green or pond mapped inside it (`islands`). Same map, same bays.
- Vehicles use up to 28 of these bays, nearest the street and the middle first,
  filled at about 55% at the start.
- The paint (`src/world/ParkingPaint.ts`) is drawn from the very bays in use, so a
  vehicle always stands between its lines: white for cars, yellow slots for
  motorbikes, arrows keeping left in the aisles, wheel stops where cars drive in.
  Worn paint, oil, tyre marks, drifts of dust and dry leaves lie over it
  (`grime` texture). In front of a place each bay is its own strip of asphalt.
- Food carts, pots and banners are not set out inside a mapped parking area.
- New vehicles arrive only out of view; each stays 40–200 s.
- The driver walks back from out of view, waits at the door (up to 10 s if the
  attendant is within 10 m), and E collects the parking money (street rate).
  The vehicle then leaves when out of view.

### Standing on the ground
- Everything that moves (people, vehicles, carts, loose cones) stands on the real top
  of what is under it: `CollisionWorld.surfaceAt`. Whoever lays a new level surface up
  to 0.2 m high reports it (`addSurface`, `addSurfaceLine`; landmarks do it by
  themselves in `Land.flat`). `paveAt` is for raised pavements only.
- A vehicle half on a kerb is tipped along its length, never sunk into it.
- Ground materials (`low…`, `ground`, `lot`, `grime`) are pushed back from the camera,
  the lowest most (`GROUND_LAYERS`); none is ever pulled forward, or it would be
  drawn over shoes and tyres. World meshes are sorted into them by `takeLow`.

### Empty land
- Land with nothing on the map is filled in by `src/geo/Kampung.ts`, in blocks of
  0.0009 degrees (about 100 m) on a fixed grid of latitude and longitude. The kind
  of ground, the houses and every plant follow from the block's coordinates and the
  map alone: the same after each reload and from each start. No `Math.random`, no
  loading order, nothing that depends on which way the lot frame is turned.
- The four kinds of block are all lawn, in shades: lush (`dark`) and dry (`light`):
  ordinary houses with fence and gate along alleys; a bin, bushes and trees by each. Worn
  (`cement`): houses and alleys only. Overgrown (`weeds`): trees, bushes, rocks, small
  ponds, no houses. (The kind names are kept from when they were earth and cement.)
- **Roadside pumps** ("pom mini", `src/world/MiniStation.ts`, after the owner's picture): all
  over the five cities, about one in every square of 1.5 km, by chance beside a road or in an
  alley (275 in all). Only where the ground is clear: no house, shop front, water, park,
  parking area, landmark or rail; at least 800 m from the next and 300 m from a real
  station. A square without such a spot has none. The spots are in
  `src/geo/MiniFuel.ts`, made by `npm run minifuel` (after `cities`, `fuel` and `bridges`),
  never by hand. The block is laid out round it. Traffic calls in at those by a road. They sell petrol like any station and are on the big map wherever they are.
  One never stands on asphalt: it keeps 1 m off every street and parking area, or is
  not built (`MINI_ROOM.street` in `Kampung.ts`).
  **Every station of Jakarta is on the big map** where it stands (`src/geo/FuelStations.ts`, made by
  `npm run fuel`; run it after `npm run cities`). Nothing points to one by itself: the player chooses.
  Its petrol goes by the game's own names (Pertalait, Pertamex), never the real ones.
- Electric poles with cables and a lamp stand down one side of every such alley.
- **Nothing invented is built on green land**: parks, woods, lawns, golf courses, fields, orchards, nurseries and
  wetlands. What the city maps leave out of those comes from `public/greens.json` (`src/geo/Greens.ts`).
  They get grass and, but for open fields, trees. Buildings that the map has there stay.
- Nothing is put on streets, buildings, mapped areas, water, landmark grounds, the
  lot, in front of shops, or where `src/geo/KeepClear.ts` knows of sea, rails,
  runways, golf courses, cemeteries, schools and the like. That file is made by
  `scripts/fetch-keepclear.py`, never by hand; the game's own map query stays as is.
- Only whole tiles are filled: on a `bare` one the land may just not be loaded yet.
- It must stay lighter than an ordinary dense street (Kemang) in every graphics
  preset. Trees past 105 m (times `props`) are drawn from the third, simplest set.

### Rivers, ponds and small bridges
- Ponds and lakes are 1.3 m deep, three quarters of the attendant's height
  (`DEEP` in `CollisionWorld`): anybody can wade in and climb out, slower the deeper it is, no
  jumping from the deep. Narrow ditches stay ankle-deep. Wheels never go in: vehicles stop at
  the bank (`drowns`), and nobody gets off into water. Only the sea stays closed.
- **Long water is a river** (`isRiver` in `src/geo/Rivers.ts`): an outline longer than 250 m and at least 5 times
  longer than wide, or a mapped river or canal wider than 2.6 m. It is **100 m deep** (`RIVER_DEEP`), from half a metre
  off its sides on, and darker. Nobody stands in it: the attendant floats, head and arms out, and swims (`AFLOAT`,
  `PlayerController.swimming`, `Human.swims`). Nobody drowns.
- **A concrete dam runs along both sides of every river and canal**, in the city and outside it: 1.2 m high, sloping to the
  water, with a coping and piers (`DAM`, `World.dam`). It stops the attendant and whatever they drive. On foot they get
  over it with a jump, pulling themselves up, and out of the water by walking on. It is open where a street or path crosses,
  and ends at its pavement.
- **Where a street or path runs over a river, or close along it, a concrete parapet stands along its sides** (`src/world/Parapet.ts`): 1 m high, outside the
  pavement or gutter, from dam to dam, with paving up to it so that no water shows in between. It is climbed like the dam and stops vehicles. Open where another street
  or path joins; a street that ends at the water has it round its end, one only cut by the edge of a map tile has not. The small footbridges keep their own railing.
- **Every edge of all other water on the map** (ponds, lakes, ditches, the sea) is finished, by
  `World.embank`. In the built-up city, that is with a street for vehicles or a building within
  40 m (`StreetIndex.builtUp`): a concrete wall, 0.34 m high. Everywhere else: a bank of bare
  earth, wet at the waterline and running out raggedly into the grass (`BANK_MARK`, the
  material `bank`, `ground` in `SurfaceSkin.ts`).
- The wall stops the attendant on foot (`CollisionWorld.addWall`, `resolveWalls`): they jump onto
  or over it from land, and climb it by walking on when they are in the water, so nobody is
  ever shut in. Where a street, path or deck lies over it there is no wall. Nobody else
  minds it: they keep off the water by themselves. The bank of earth stops nobody.
- Stretches of either shorter than 40 m go with what is on both sides (`src/geo/CityEdge.ts`).
  City or country follows from the map alone (`MapData.town`), never from what is loaded next door.
- Neither where a street or building stands, where other water runs in, or where a tile cuts
  the water (`Area.cut`): each tile has its own piece of it (`waterPiece`).
- Landmarks that lay their own pool or paving over a mapped pond get nothing there; those that
  show the mapped water do (`OWN_WATER_SHOWS`).
- Small footbridges cross the rivers about every 500 m, where no street does so already
  (`src/geo/BridgeList.ts`, made by `npm run bridges`, never by hand). They are footpaths:
  people use them and both maps show them. None where the water is over 75 m wide or
  a building is in the way.
- Trees, stalls and other street furniture are never put in water.

### The sea
- `src/geo/Coast.ts` knows the shore of the whole city. The attendant cannot walk or
  drive into the sea (`CollisionWorld.seaAt`, `ashore`): they slide along the shore.
  Streets, paths and decks over the water (anything with `addSurface`) are open.
- Sea drawn inside a landmark is laid with `Land.sea`, not `flat`; it is walled, but not toward the open sea.
- Whoever is at sea from the start (an old save) is put on the nearest land.
- Lawns of mapped parks stop at the shore, in the world and on both maps.

### Stray cats
- A few stray cats live **in alleys only** (`src/game/StrayCats.ts`, looks in `src/world/Cat.ts`): at most
  `CONFIG.cats.most` near the attendant. An alley is a way at most 3.6 m wide with houses on both sides (`alleysOf`); a path
  through a park or a wider street is none.
- They sit, lie, wash and stroll along the side, step aside for whoever walks by, and dash off when somebody runs at them or
  a vehicle comes. Nobody can hurt them. They come and go unseen.

### Traffic cones
- Orange cones are for parking only: the main lot and the mapped parking areas,
  never on ordinary streets or as roadworks.
- Main lot (`lotCones` in `LotBuilder.ts`): 8-11 at random besides the two at the
  mouths, never where a vehicle drives through or turns into a bay.
- Other areas (`areaCones` in `World.ts`): up to two at the way in and 2-5
  along the edge, outside the bays. Places are seeded, so they stay put.
- Kicking one (P, `src/world/LooseCones.ts`): it flies off tumbling (further
  after a run-up), bounces off walls and stays lying; it can be kicked again.
  Vehicles and people push it aside, nobody brakes for it. After 25 s it is back
  in its place once both spots are out of view. No effect on reputation or risk.

### Sky by device time
Pagi and siang keep the normal light sky. Sore turns to dusk (low sun in the
west, deep blue sky with an orange horizon, dimmer warm light); malam turns
to night (near-black sky, cool moonlight, faint clouds), still bright enough
to play. Changes as soon as the device clock passes 15:00, 18:00 or 04:00.

### Streets are never under a building
- No building stands on a street, an alley or a path, unless it is raised over it on columns (mapped as a bridge,
  `Building.open`). This is enforced in the map data (`src/geo/ClearStreets.ts`, the last step of `parseOsm`),
  so cars, motorbikes and people never pass through a wall.
- A street that ends inside a building (a dead end mapped into it) is cut back to stop just short of the wall
  (0.3 m past the street's edge clearance); if almost nothing is left of it (under 3 m), it is dropped. Where the
  loaded radius cut a street is not a dead end.
- Where a street goes through a building, its width (plus 0.35 m, or 0.2 m for a path, each side) is cut out of the
  building: the pieces on either side stay, each with its own walls. The biggest piece keeps the building's name,
  shop and people; the others are plain. Slivers (under 4 m², or thinner than about 1 m) go.
- Judged on whole streets as mapped, at the widest they may be fitted, so every stretch of map (the start and each
  tile) cuts the same building the same way; pieces belong to the tile of the whole building (`Building.origin`).
- Tests check it on every start place and on a made-up block; a scan of all five cities (one spot every 400 m) found
  none left.

### City detail
- Wear comes from `src/world/SurfaceSkin.ts`, by world position: patched,
  cracked and oil-stained asphalt with manholes and damp spots, chipped road
  paint, rain-streaked and mouldy walls, mossy roof tiles, rusty sheet metal,
  guiding blocks on the pavements.
- **What is green on the map is grass in 3D.** Open land (olive on the map, `LAND`) is
  lawn, a little drier than a kept park and worn bare in patches (`ground` in
  `SurfaceSkin.ts`, on the grass texture); parks, grass and pitches (bright green) are the
  kept lawn (`grass`). Water, streets, paths, parking areas and landmark grounds lie over it
  and keep their own look.
- Every house (`use: 'house'` without a shop in it; no other building) has
  finely cracked walls: thin, short, faint cracks and small clefts, as colour
  only (no relief, no bare brick, nothing wide or black). One
  tiling picture made at startup (`src/world/CrackTexture.ts`), shifted per
  house and wall direction; `houseMark` tells the shader which walls get it.
- Concrete underfoot (raised pavements, shop terrace, footpaths and alleys,
  cement slabs on open land) has small cracks, from the same picture as the
  house walls (`concreteCracks` in `SurfaceSkin.ts`). Asphalt, grass and bare
  earth do not get them.
- Windows hold curtains, rooms, office blinds or security bars (tralis), also
  worked out in the shader.
- Street props: angsana trees, weeds, parked motorbikes in front of shops
  (solid; never on the pavement), banners, billboards on primary and secondary
  roads, tangled wires with house drops, open drains with slabs, roof sheds,
  aerials and dishes.
- After dark (`lightCity`: malam full, sore about half) windows, signs, shops,
  street lamps, headlights and tail lights come on. Pools of light on the
  street are flat glowing quads; only 4 real lights exist and follow the
  nearest lamps.
- **Filling stations** (`src/world/FuelStation.ts`): two islands side by side,
  one where there is no room, each under its own red and white canopy
  "PERTAMANA": yellow and black kerb, a pump with two faces (display, keys, blue,
  red and green nozzle with hoses), the pillar with the grades, safety signs and
  extinguisher, a poster stand, a red bin and a red and white hoop. They face
  the nearest larger street. The ground is reserved before any other street
  furniture is laid. Company, grades and emblem are altered: never use the real ones.
- **Hospitals** (`src/world/Hospital.ts`) keep their real footprint and number
  of floors. A public one (name has RSUD or "Umum Daerah", or OSM
  `operator:type=government`; `hospitalOf` in `src/geo/OsmParser.ts`) is white
  with green piers, blue-green glass and red tiles; every other is cream with
  dark blue windows, green accents and a flat roof. Buildings inside the grounds
  share the design; the largest (`lead`) gets the tower, entrance roof, IGD,
  ambulance, direction board and flag, each only where the ground is free.
  Entrance roofs may hang over the hospital's own lanes, never over a street.
  Signs say RUMAH SAKIT or RSUD, never the hospital's real name. Clinics,
  puskesmas and doctors keep the plain public building.
- **Other public buildings** get a design of their own from their map tags
  (`facilityOf` in `src/geo/OsmParser.ts`; the design is picked in
  `src/world/Facilities.ts`), in the starting areas and in every tile streamed
  in beyond 500 m alike: police, fire station, school and government office
  (`Civic.ts`); mosque, church, temple (`Worship.ts`); mall, restaurant, market,
  office, apartments, parking building (`Commerce.ts`). Colours and layout
  follow real ones near the start areas, seen on Google Maps as a reference
  only: never copy a photo into the game. A colour mapped in OSM
  (`building:colour`, `roof:colour`) wins over the design's own.
  - Footprint and floors are always the mapped ones. In a compound the largest
    building (`lead`) gets the entrance, sign and flag; the rest share the colours.
  - Whatever stands in front (porch, flag, sign wall, fire truck, minaret, bell
    tower) goes only where the ground is free (`Site.reach`, `Site.settle`).
  - Signs name the kind of place (MASJID, KANTOR POLISI SEKTOR), never its real
    name. Chain shops and restaurants keep the altered brand front.
  - Adding a kind: a `Facility` in `src/geo/types.ts`, its tags in `facilityOf`,
    a design in `Facilities.ts`, and its tags in the Overpass query if new. When
    the query changes, raise the number in `TILE_PREFIX` (`src/geo/OsmClient.ts`).
- **Famous places** (`src/geo/Landmarks.ts`, models in `src/world/landmarks`):
  each has a model made for it, at its real latitude and longitude, direction,
  outline and height. It takes the place of whatever the map has on its site;
  `solid` lists the parts nobody walks through (`'open'` after the height: a roof on posts, free below) and `clear` the ground kept
  empty. To add one:
  1. Its map ids and the way its front looks in `SITES`
     (`scripts/fetch-landmarks.mjs`), then `npm run landmarks`.
  2. An entry in `LANDMARKS`: name, `solid`, `clear` (`part` for a piece of a
     bigger place, which gets no star on the map). At most 63 solids; those of
     two places may not overlap (tested). Under a raised deck only the pillars
     are solid; long rows of them are in `src/geo/Pillars.ts`, each clear of the
     carriageways.
  3. A function named after its id in a file of `src/world/landmarks`. Metres,
     x to the right, z toward the viewer, y up; helpers in `Land.ts` and, for
     whole walls, porticos, minarets, stalls, courts, groves and bridge decks,
     in `Shared.ts`. Less than 130,000 triangles. The material `metal` has rust
     on it: only for old sheds and markets, `trim` for clean modern roofs.
  4. Look at it: `npm run dev`, then `/landmarks.html?ids=<id>` beside photos,
     and in the game with `?landmark=<id>` in the address.
- **Well-known buildings** of the five cities (`src/geo/CityPlaces.ts`: towers,
  malls, churches, mosques, temples, campuses, schools, hospitals, police, night
  life): one line each, keyed by OpenStreetMap id, with style, colours, height
  and crown. Position, direction and outline always come from the map. The id may
  be that of a campus or hospital ground: its buildings then share the look. The
  styles are in `src/world/city`; hospitals only change colours in `Hospital.ts`.
  Every other building keeps the design of its category. Look at one with
  `?at=<latitude>,<longitude>` in the address.
- A new `?landmark=` or `?at=` in the address wins over the saved spot of a shift
  in progress; reloading the same address goes on where the shift was.
- When a tile's streets take over 4 s or the map servers refuse, the famous
  places and stations of that tile are shown without them (`bare` in
  `WorldSession`) and the tile is replaced once its streets arrive.
- A map server that refuses is not asked again for 2 minutes, 5 after "too many
  requests" (HTTP 429), also across reloads: asking while blocked prolongs it.
- **Stations, bus terminals and Transjakarta haltes** all stand on their real
  outlines (`TransitData.ts`, designs in `src/world/city/Transit.ts`), put on the
  map by `addTransit` in `src/geo/City.ts`. Elevated ones are `open`: columns
  keep clear of the carriageway and people and traffic pass below. The tracks
  between them come from the highways file, see "Toll roads, flyovers and railways".
- Signs on real places name the kind of place (HALTE BUS, STASIUN, UNIVERSITAS);
  real names appear only on the maps. Photos are for looking only.
- **Graves** (`src/world/Tombs.ts`) are props, drawn with instancing: turfed mound with a granite
  plaque (most of them), marble, polished granite, tiles, old cement, crosses in a corner of
  their own; white soldiers' graves with a helmet at Kalibata; ledger stones at the Prasasti
  museum. All in one cemetery lie the same way. Their stone is `stone` in `SurfaceSkin.ts`.
  The names on them (`TombArt.ts`) are made up; never a real person's. None stands in
  water, on a street or on a path, and people walk round them (`TOMB_SOLID`).
- Water mapped inside a cemetery is one of its `rings` (`water`): lanes end there, no tree or
  grave stands in it.
- Flat layers of a landmark lie in this order, by `polygonOffset`: paving, grass
  and water, path, asphalt, basin, paint.
- Lettering is painted at startup on one sheet (`src/world/PlaceArt.ts` with
  `SignArt.ts`), wall and dome patterns on another (`PatternArt.ts`). Pictures
  with a light behind them after dark use the material `patternsLit`.

### Toll roads, flyovers and railways
- Everything that runs above or apart from the ordinary streets comes from
  `public/highways.json` (`src/geo/Highways.ts`), fetched once with the first city; without
  it the game runs as if there were none. `npm run highways -- <java.osm.pbf> <cache file>` writes it and
  `src/geo/LiftedData.ts` from the same OpenStreetMap extract as the cities. **Lines and widths
  are those of the map; heights are worked out** (layer by layer, with clearance over what
  is crossed), because OpenStreetMap has none.
- Order of the scripts: `cities`, `highways`, `greens`, `fuel`, `streets`, `bridges`, `minifuel`.
- A flyover in `LIFTED` leaves the ground; the streets under it stay. One
  that is the only way across stays a street on the ground, so nobody is cut off.
- **On foot the attendant may enter everything**: ramps, toll roads, flyovers and footbridges. Passers-by and joggers
  use the footbridges only; `CONFIG.highway.walkers` (off) would send them up ramps and along toll roads too. **By vehicle only what has four wheels or more and is no angkot or Jeklungko**: cars, vans,
  pickups, taxis, buses and trucks. Motorbikes, bicycles, bajaj, angkot and Jeklungko are held at the foot
  of the ramp, with a message. One rule for the player and for traffic: `mayUseHighway` (`Fleet.ts`). The two
  rules have nothing to do with each other. Railways carry no trains yet.
- **Heights** (`src/sim/Decks.ts`): every deck knows its height; a mover or person has `y`. Whoever is more than
  `LEVEL` (2.4 m) above or below is on another level: no collision, no talk, no shop from up there.
  Anything new that looks for who is near must ask for the level too (`sameLevel`).
- The attendant can jump over a crash barrier or the low wall of a flyover (and fall), never over the railing of
  a footbridge. A refresh puts them, or their car, back on the deck once it is built (`backUp` in `GameApp`).
- **Footbridges** have stairs to the street wherever there is room for them, and hang lower where a flyover
  passes over (`lowerBridges`, never under 4.6 m). They pass over low shelters. One with fewer than two ways down on
  the map (`shut`) gets stairs where its pieces meet too. Some still have a way down on one side only.
- **Monas and Merdeka Square** are laid out as mapped (`src/geo/Merdeka.ts`, metres in the monument's own axes): setts,
  lawns, hedges and Diponegoro round the tower, the green fence round the park with its gates open wherever a street or
  path runs (`src/world/Merdeka.ts`). Along Jalan Medan Merdeka (`AROUND_MONAS`) stand big shade trees and no
  advertisements; on its western side concrete barriers, hedges and palms in the median, with gaps for walkers.
- **Tall places are seen from afar** (`src/world/Skyline.ts`): Monas, Plaza Indonesia and every famous place with a solid of
  80 m or more (`TALL_PLACES`). One mesh, one draw call, made from the same models: `Sketch` runs a model only to learn its
  towers, and the windows are painted by the shader (lit at night). It takes over where the haze hides the real one, whatever
  the graphics preset, and pales with distance, rain and fog (`towerHaze`). A new tower needs nothing but its solid in
  `LANDMARKS`; more than `MOST` (64) towers need more room in the shader. One place is drawn up per frame.
- **Famous places are checked against photographs**: shape, number of storeys, colours and ground. Where no free photograph was
  found the model follows the map and general knowledge; do not claim otherwise.
- **Photos of Google Street View and Mapillary are looked at, never copied or measured**: no texture or position from
  them goes into the game. Positions come from OpenStreetMap, textures are drawn in `Textures.ts`.
- **No row of shops or house stands at the end of a footbridge** (`bridgeFeet`, `givesWay` in `ClearStreets.ts`): 26 m along
  the street stays open and is paved, with a small bus shelter by the street if no other stop is within 45 m
  (`underBridges` in `Outdoors.ts`). Haltes, stations, malls, schools and places of worship stay.
- **Lines for walking** (`HighSite.ways`) run over the footbridges, and with `CONFIG.highway.walkers` along the edge of
  ramps, toll roads and flyovers. About 4 in 10 passers-by who come by a footbridge take it.
- **Highway traffic** (`src/game/HighwayTraffic.ts` on the net of `src/sim/HighwayNet.ts`): at most
  `CONFIG.highway.vehicles`, by lanes, kind of road and hour of the day. It keeps its lane and distance, overtakes on
  the right, lets others in one by one at a ramp, slows for bends and gates, stops for people and
  the player's car, and goes on into the street traffic or comes from it. It appears and vanishes unseen.
  Buses have the elevated busways to themselves.
- Those cars are drawn by `src/world/HighwayCars.ts`: a simplified copy, one draw for all of a kind; only the
  nearest few in full. A new vehicle gets its copy by itself.
- `src/world/Highways.ts` builds decks, piers, ramps, barriers, guardrails, lamps, direction
  boards, toll gates, busways, tracks with masts and wires, level crossings, footbridges
  and power lines. A pier or tower never stands on a carriageway.
- Buildings give way: `clearDecks` (`ClearStreets.ts`) cuts back or drops what a deck or tower goes through. Tall
  props (trees, poles, billboards) stay out from under decks (`TALL` in `World.ts`). Tunnels are not built.
- Boards and road signs are on `src/world/RoadArt.ts`. Direction boards name real districts, as maps do.
- Traffic lights (`src/world/Signals.ts`): one for every way into a mapped junction, on the
  left kerb before it, facing who comes.

### Everyday services and outdoor places
- `serviceOf` (`src/geo/Services.ts`) reads the kind from the map: bank, clinic, pharmacy, post
  office, library, supermarket, car dealer, warehouse, substation, pump house, storage tank, sports hall.
  Each has a design in `src/world/Services.ts`. A point inside a small plain building
  makes that building one (`houseServices`). **`service` changes the look only**, never a rule of the game.
- `src/world/Outdoors.ts`: pitches (the size tells the sport, `sportOf`), playgrounds, bus shelters,
  chargers for electric cars and cash machines, where the map has them and there is room.
- Their boards are on `src/world/ServiceArt.ts` and name the kind of place, never a real company.
- A new kind on the map gets a `Service`, a design and a board; a test goes through all of them.

### Shop fronts

- Behind the glass of a street or mall shop is a **room in perspective**, not a flat wall of
  goods (`src/world/ShopArt.ts`, drawn in code): glazing in five bays with double doors in the
  middle, a BUKA sign, and somebody at work. There are four:
  - **minimarket**: aisles of snacks, coolers, a till with a cashier in red and blue. Minimarkets
    and grocers (sembako);
  - **coffee shop**: bar with espresso machine, pastry case, menu board, hanging lamps. Coffee,
    ice cream, bread and cake shops;
  - **restaurant**: tables and chairs, pictures of dishes, menu board. Fast food, warung, bakso,
    mie ayam, sate, padang;
  - **general store**: tubs, pans, brooms, a till. Every other shop.
- The name on the sign decides which (`front` in `Brands.ts`, `frontOf` in `Textures.ts`). Banks
  and fuel offices keep a plain hall; closed shops their shutter; unknown ones dark glass.
- A frontage shows the bays that fit its width (`pickFront`), so nothing is squeezed and
  neighbours differ. They glow after dark. Goods carry the game's own names only.

### Pavements
Raised pavements (15 cm) and the shop terrace are recorded as walking surfaces
(`CollisionWorld.paveAt`): the attendant steps up and down the kerb and every
walker stands on top instead of sinking in.

### Parking post
The attendant's booth at the lot has painted steel sides (stencilled PARKIR,
tariff card, stickers, chipped paint, rust at the foot), a galvanised ledge
and corner posts.

### How people look
- **Everyone is a modelled character** (`public/cast/*.glb`, loaded by
  `src/world/Cast.ts`): 20 people of 210-285 KB with a 1024 px texture, and the
  attendant, one file of 260-340 KB per outfit with a 2048 px texture, **bareheaded and empty-handed**. Each has
  about 13,000 triangles close by and 2,400 beyond 17 m. Body, clothes, hair and shoes are separate parts of one skinned mesh with the driver's 15
  bones plus 10 half-turn helper bones (`*_h`). All movement still comes from
  `Human.ts`; a file that does not load falls back to the figure built in code.
- The two cashiers (`cashierMan`, `cashierWoman`) are dyed in the colours of their shop (`dyed` in
  `Cast.ts`). The alpha of their texture is no transparency: 255 stays as it is, 170 takes the
  first colour (shirt), 85 the second (collar and sleeves).
- Adding or changing a person: work from a front, side and back reference, look
  at the result from the front, side, back and three-quarter, then in every pose
  (walk, run, sit, ride, push, lean) and on the street before calling it done.
- **The attendant's hats and tools are files of their own** in `public/gear` (`src/world/Gear.ts`): `hat-<outfit id>.glb`,
  `lightstick.glb`, `detector.glb` (the Garret), `baton.glb` and `flag.glb`. They are plain glTF that any 3D program
  opens, in the same scale as the person (metres, times `unit` 0.8738 in the game). A hat has its origin at the joint of the head and a tool in the middle of
  the closed fist, pointing up; the baton's is at its belt end, pointing down. To change one, replace its file and keep the name and origin; the
  flag's cloth must stay a mesh named `cloth`, which waves. Which ones an outfit has is in
  `look.hat` and `look.tools` in `Character.ts` (first the right hand, then the left thigh). A file that does not load is left off.
  Under every hat there is a full head of hair (or a haircut, pressed flat): a new hat must be wide and high enough to cover it. The belt loops are drawn in code.
- Only the attendant's chosen outfit is fetched, with its hat and tools, when it is picked; they keep
  what they wear until it has arrived. **A new outfit** needs a row in
  `Character.ts`, a model `mc-<id>.glb` without hat or tools (without the file it is drawn in code), its `hat-<id>.glb`, and
  `npm run avatars` for its picture (of a vest also one without the hat, `<vest>--none.webp`, one of each single piece, and one of each pair of shoes from close by); so does any change to how an outfit looks.
- **Trousers or shoes of no outfit** are a model with nothing else in it, `mc-<id>.glb` (shorts with their bare legs), on the same skeleton and
  in the same place as those of an outfit; they need a row in `PIECES` and one in `EXTRA`, and `npm run avatars`. The Convirse have a patch of our own, never the
  star or name of a real make.
- Tags, name tapes, badges, prints and sleeve patches are not in the model:
  `dress()` in `PlayerController.ts` lays them on the cloth (`Decal.ts`), where
  they bend with the body. Keep them clear of pockets and silver strips.
- Lightstick, metal detector, flag and a baton bought by itself hang **in a loop at the right thigh**, pointing down; the
  second tool of a whole uniform, the baton, hangs at the left one and stays there. For a whistle (`gesture` 'direct' or 'stop') and
  1.5 s longer the attendant has the tool in the right hand (`stow` in `PlayerController.ts`).
- In the hand it is held **in the fist** (`Human.grip`), the right
  elbow bent to carry them. They point up as far as the wrist allows without
  leaving the line of the fist (`animate()` in `PlayerController.ts`). The
  flashlight sits in the left fist the same way.
- Riders hold the grips (`holdBars`, grip position from `BikeModel.ts`).
- The fallback figure is built in code (`src/world/Human.ts`), one skinned mesh: face with
  eyelids, irises, lips, nose and chin; hair with a hairline, sideburns and
  uneven volume (long hair falls beside the face); hands with four fingers and
  a thumb; shirt collar, hem, sometimes a belt and buttons.
- Surfaces come from a shader (`personSkin` in `src/world/PersonSkin.ts`) by a
  per-vertex kind: skin (uneven tone, soft sheen), cloth (weave, folds, worn
  patches), hair (strands, shine), shoes. It uses no textures.
- The outfits from here to Pemudi Oranye are bought in a clothes shop, not on the start screen (section 4, step 4).
- The **FDR** outfit ("Forum Dua Ribu", our own made-up club) is a black shirt
  with a tiger print on the back (`src/world/ShirtArt.ts`), a red-and-white
  sleeve patch and a red peci. Never use the name, branch or emblem of a real
  organisation.
- **Dinas Berhubungan** (white long-sleeved shirt, navy tapes with gold thread,
  the player's own first name on the chest, a patch on each sleeve) and
  **Satpum** (cream short-sleeved shirt, white name tape, gold pocket badge,
  one sleeve patch) share `serviceShirt` in `Human.ts`; the patches are drawn
  in `patchArt` (`src/world/ShirtArt.ts`) with our own words and emblems.
- Every **Versi Resmi** outfit wears a topi pet, the peaked cap of a service
  uniform (`peakedCap`): glossy visor, gold chin strap, round star badge of our
  own.
- The **Tantara** outfit is an army-style uniform in two-green
  camouflage (#04360E on #3B4D3C, drawn in the shader) with a name tape and no
  emblem of any kind.
- The **GRID JAYA** outfit ("Gerakan Rapi Isi Deretan", our own made-up club)
  is a black shirt with the same logo on chest and back (`gridPrint`) and a red
  peci. The logo is our own drawing; same rule as FDR.
- The **Pemudi Oranye** outfit is a red-orange field uniform with black flame
  camouflage (drawn in the shader): button strip, flapped chest and thigh
  pockets, gold-edged patches, shield, name tape. Emblem and name are our own;
  never copy those of a real organisation.

- **Everything worn lies on the body**: vest strips, zip, whistle cord,
  pockets, patches, name tapes and the lettering on the back are shaped to the
  torso, sleeve or leg (`panel`, `limbPanel`, `printOn`) a few millimetres off
  the cloth, and move with it. Never add clothing as a flat plate.
  The same goes for every passer-by, vendor, rider and officer: towel and bag
  straps (`overShoulder`), bags (`pack`), cardigans, jackets and aprons (`wrap`),
  headscarf, cap peak, helmet visor and the lettering on the back.
- **Street cast** (`src/world/People.ts`): everyone is one of fifteen fixed
  characters modelled on the owner's reference pictures. Ten walkers (woman in
  headscarf and navy tunic, girl, boy, grandfather and two grandmothers with a
  walking stick, woman in sweater, woman in T-shirt, young man in open jacket,
  man in polo), three riders (touring jacket, peci and T-shirt, green Gojik
  jacket), two sellers with sarong and apron, for carts and food stalls. Police
  and soldiers have their own models, a police rider with a helmet too. `model`
  in the look names the file. Do not go back to random clothes. Real brands' names and logos stay out.

  Two of the women on foot (sweater, navy tee) also ride motorcycles.
- **Bags**: every walker comes in two versions, without a bag and with one, dealt
  equally (`dealWalkers` in `People.ts`). `BAGS` there says who wears the charcoal
  canvas backpack and who the cream crossbody bag, never both; a new walker needs
  a row in it. Joggers, riders and sellers go without. `src/world/Bags.ts` shapes the
  bag once per person and pulls its straps tight over that body: over clothes,
  under long hair. `src/world/BagSkin.ts` paints the cloth, zips and stitching
  with their relief on one 1024 px sheet. Labels stay blank: no brand.

### Player body
- Whoever drove a car in and pays for it is always an adult; children only walk.
- The attendant is solid to people and vehicles. Bumping a person: a surprise
  gesture and a quick step aside.
- **The attendant's horn makes people get out of the way** (`src/game/Scare.ts`,
  `honked`): heard 10 to 30 m ahead, further at speed (a bicycle bell 6 to 14 m), not
  through walls. Everyone near starts, hands up, looking round. Walkers, joggers,
  patrols, customers and people at stalls who are in the way then run to the nearer
  side with room, let the vehicle by (4 s at most) and go on; who sits right in the way gets up first.
  Stall sellers step aside and come back. A cart is steered off its line and pushed on
  faster, or held back when it was about to cross. Other drivers' horns do not do this.
- **A vehicle that runs into a hawker's cart breaks it at once**, the attendant's or anybody
  else's, a cart being pushed or a stall by the street (`WorldSession.breakCarts`,
  `src/world/CartWreck.ts`): it goes over with its goods flying, the seller shouts
  (`CART_BROKEN`) and runs away out of the vehicle's path. It does not stop or dent the
  vehicle. Eating customers leave without paying. After a minute, once nobody looks, the wreck is
  gone and trade starts again. Below 1.2 m/s the attendant only nudges the cart.
- Bumping a moving vehicle: it stops, without a horn, until the attendant moves 0.7 m away.
- Gates and walls block; jumping climbs short objects.

### Buildings are solid
For the attendant, for everybody on foot and for what the attendant drives; the city's own traffic keeps to streets, which
are cut clear of buildings.

- **The outline** of every building, as high as it is, is solid as soon as its part of the map is there (`addPolygon`).
- **What is drawn outside the outline is solid too** (`src/world/Shell.ts`, `src/sim/Shells.ts`): walls, columns, porches,
  fences and signs, at ordinary buildings and famous places alike. It is worked out from the finished drawing, once, when a
  block is built: each upright face at the height of a body (0.5 to 1.7 m, reaching at least 0.75 m) that nothing covers yet
  becomes a line on the ground with its height. So nobody has to list it, and it never depends on the camera, the distance
  or the graphics preset. Not solid: plants, water, light (`SOFT`), and anything across a street, a path or a shop door.
- **Roofs** are kept as heights per half metre (`Shells.roofAt`). After the jump of the cheat HIGHJUMP one comes down on the
  roof as drawn and walks on it; a rise over 0.6 m up there is a wall. Under a roof or an overhang the jump is an ordinary one.
- **No step leads through a wall** (`resolve` with `from`, `entered`): however fast one is, however long the frame takes and
  whatever pushes, whoever would end up in a building, behind a wall or jammed between two stays where they were. Running and
  driving are worked out in steps of 0.3 m at most. Getting out of a hemmed-in vehicle is only to a free spot on this side of the wall.
- **The only ways in are the doors of the shops to walk into** (7.6; `src/sim/Door.ts`, `src/world/ShopDoors.ts`). No
  other building gets a door or a room by chance.
  - Within 1.7 m in front of a door, on foot, P shows **"Masuk minimarket"** (or toko baju, toko sepatu, barbershop), before anything else
    P could do there. P opens it for 4 s, longer while somebody stands in it. From inside it opens by itself.
  - For the people of the city it opens by itself; the attendant may go in with them.
  - With a vehicle or cart right in front: "Pintunya terhalang". A door with `locked` set says "Pintunya terkunci"; none is locked at present.
  - To vehicles every shop door is shut, open or not.

---

## 10. Light gameplay rules (performance and data)

Every texture and every piece of map data must keep the game smooth on a
middle-speed connection (about 5 Mbit/s) and a modest device.

**Textures**
- Paint textures on a canvas at startup (`src/world/Textures.ts`, `make()`).
  Never download image files for textures, models or sprites. The only
  exception is the cast (`public/cast`): at most 300 KB a person and 5 MB in
  all for the street, fetched together with the map, and at most 350 KB per
  outfit of the attendant, fetched one at a time.
- Keep a texture within 512×512 pixels in all (a tall strip such as 256×1024
  for a pole is fine). Only atlases (signs, decals, shelves, shop fronts) may be larger,
  never more than 4096×2048.
- Detail that needs no texture belongs in a shader worked out from the
  geometry (as `src/world/MotorSkin.ts` does for vehicles and `CartSkin.ts` for carts).
- `make()` paints at full size and keeps the texture at the share of the graphics
  preset (10a): 0.5, 0.75 or 1 (on phones 0.5, 0.5, 0.75, 1). With 4 GB of memory or less, or
  Data Saver, never more than 0.5.

**Map data**
- **The game stores the map, never buildings**: a city is one packed file of map data
  (`public/city/<id>.0.bin`, 9 to 23 MB, more parts past 24 MB since the host takes 25 MB a file),
  and all 3D is built from it while playing.
- `CityPack` (`src/geo/CityPack.ts`) keeps the file compressed in the Cache API
  (`parkir-map-v2`) and in memory, and unpacks squares of about 400 m only as they are needed.
  A new version of a map replaces the old one.
- Each city reaches 850 m past its border, so the streets go on while the player is asked.
- The map comes in 400 m tiles (`src/geo/Tiles.ts`) out to 400 m round the player
  (`GEO.reach`), built in 3D at once and dropped past 600 m (`STREAM.dropAt`).
  People, traffic and sellers live in tiles within 330 m (`liveAt`).
- Only outside the five cities (Tangerang, Depok, Bekasi) are the map servers asked,
  one request at a time; such tiles are kept in the same cache. Never ask them inside Jakarta.
- `npm run cities -- <java.osm.pbf> <work dir>` writes the files from a Geofabrik extract of
  Java, with the same tags as `OsmClient.queryFor`: change both together.
- A building with a street through its outline stands over it on columns
  (`raiseOverStreets`, drawn by `skybridge`): `building=bridge`, `layer` 1 or more,
  or a real street clearly passing through. Never put it on the road.
- Ask Overpass only for tags the game draws, with `out geom qt`.
- Overpass mirrors (`GEO.endpoints`): maps.mail.ru first, then overpass-api.de,
  overpass.kumi.systems, overpass.private.coffee. A mirror that refuses (429)
  or times out rests for 2 minutes; the last good one is asked first. A failed
  tile is asked again after 8 s, rounds that all fail back off up to 30 s, and
  the player sees "Server peta lagi sibuk, sedang dicoba lagi…".
- Over a slow link (`LIGHT.net`: Data Saver, 2G/3G, or under 5 Mbit/s), fetch
  tiles earlier (`STREAM.liveAt` 420 m instead of 330 m) and give each 45 s
  instead of 25 s before trying another endpoint.

**Scene**
- Instance repeated props (`PropField`), batch static geometry per material
  (`MeshBatch`), share materials; never one material per object.
- Props are drawn by `PropRenderer`: full detail and shadows only close by
  (24-46 m by size), a simplified version beyond, small things not at all past
  about 105 m. Give every new prop a range there.
- Vertices are packed (32 bytes); map-wide batches are cut into 110 m squares;
  flat things on walls and ground cast no shadow; working arrays are cleared
  once built.
- Budget on Medium: about 1-2 million triangles and at most about 1100 draw
  calls a frame (shadows included). Measure before and after adding detail.
- Nothing may hold up a frame. Building a tile is cut into steps
  (`src/app/steps.ts`: a generator that yields after each building, mesh or
  stretch of street) and gets `WORLD.frameBudgetMs` = 5 ms a frame; pavement and
  cart planning gets 1.5 ms. New heavy work follows the same way.
- Things that never move take no matrix work: regions, stalls and props have
  `matrixWorldAutoUpdate = false`, people and vehicles out of sight or standing
  still too. Leave `matrixAutoUpdate` off on the scene root, or everything is
  worked out again each frame.
- `SceneManager.warm` prepares every city material and texture before play.
- Draw people within `SEE` = 150 m. Take down built tiles beyond
  `STREAM.dropAt` (600 m).

---

## 10a. Graphics presets

Four presets, chosen in Setelan > Kualitas gambar. All numbers are in one table,
`src/game/Graphics.ts`; nothing else decides by preset name.

**1. LOW (Rendah): performance priority.** For entry-level phones and devices with
little GPU power or memory. Half-size textures, simple lighting and small
shadows, a blurred sky in reflections, no post-processing, few weeds and early
simplification of props and facades, the shortest view. On phones and tablets
it is half of Medium: half the pixels, view, texture size and detail.
Aims at a stable frame rate, low memory use and a long battery life.

**2. MEDIUM (Sedang): balanced.** For mid-range phones and everyday laptops.
Standard textures, basic moving shadows, moderate reflections, standard detail,
a medium view. Balances picture, frame rate and use of the device. On phones and
tablets it is what holds 60 on a Galaxy S22: half-size textures, no sun shadows, no
lamps with real light, about 1 pixel per CSS pixel.

**3. HIGH (Tinggi): enhanced picture.** For flagship phones, gaming laptops and
capable computers. Full textures, detailed shadows, clear reflections, dense
detail and plants, a long view, ambient occlusion on computers. Picture first,
as long as it stays smooth.

**4. ULTRA: best picture.** For premium gaming phones and PCs with a powerful
graphics card. Full textures at the greatest sharpness, the finest and widest
shadows, more lamp light, the sharpest reflections with clouds in them, extra
plants, the most detail, the longest view; on computers also finer shaders of
objects (below), finer ambient occlusion, a glow round bright lights, and at least 1.5 pixels per CSS pixel.

| Computer / phone and tablet | Low | Medium | High | Ultra |
|---|---|---|---|---|
| Pixels per CSS pixel, at most | 1 / 0.71 | 1.5 / 1 | 2 / 1.75 | 3 (at least 1.5) / 2.25 |
| Pixels in all, phones (tablets x1.4) | 0.16 M | 0.32 M | 0.95 M | 1.6 M |
| Texture size | 0.5 / 0.25 | 0.75 / 0.5 | 1 / 0.75 | 1 |
| Anisotropy | 2 / 1 | 4 / 1 | 8 / 4 | 16 / 8 |
| Shadow map (px) | 1024 / none | 2048 / none | 4096 / 1536 | 8192 / 2048 |
| Shadow reach (m) | 26 / none | 38 / none | 48 / 30 | 70 / 40 |
| View (m) | 230 / 70 | 330 / 140 | 370 / 250 | 400 / 330 |
| Facade detail up to (m) | 55 / 18 | 75 / 35 | 100 / 65 | 150 / 90 |
| Reach of prop detail | 0.6 / 0.2 | 0.85 / 0.4 | 1 / 0.75 | 1.5 / 1 |
| Frames a second, at most | screen / 60 | screen / 60 | screen | screen |
| Shadows drawn every … frames | 2 / – | 1 / – | 1 / 2 | 1 |
| People move in every frame up to (m) | 20 / 5 | 35 / 10 | 60 / 28 | 150 / 60 |
| Weeds | 35% / 10% | 70% / 20% | 100% / 70% | 200% / 120% |
| Street lamps with real light | 2 / 0 | 3 / 0 | 4 / 2 | 6 / 3 |
| Sky in reflections | blurred | soft / blurred | clear | sharpest, with clouds |
| Ambient occlusion (samples) | no | no | 12 / no | 20 / no |
| Glow | no | no | no | yes / no |
| Finer shaders of objects | no | no | no | yes / no |

Performance profile, measured at the start of a shift in Kemang on an Apple M2 Pro
(computer 1440x810 at 1x; "phone" is a simulated 844x390 screen on the same Mac,
so real phones are slower). The phone column predates the lighter phone presets
above (December 2026) and is to be measured again:

| Computer / simulated phone | Low | Medium | High | Ultra |
|---|---|---|---|---|
| Pixels drawn (million) | 1.2 / 0.6 | 1.2 / 1.0 | 1.2 / 1.7 | 2.6 / 2.6 |
| Draw calls | 654 / 629 | 758 / 718 | 1665 / 800 | 2018 / 975 |
| Triangles (million) | 1.1 / 0.9 | 1.5 / 1.3 | 3.4 / 1.4 | 4.2 / 1.9 |
| Time per frame (ms) | 7.7 / 6.9 | 7.9 / 6.9 | 14.1 / 9.8 | 36.6 / 11.3 |

Rules:
- **LOCKED. Every new change must strictly follow the presets above.** The numbers were agreed with the
  owner (30 December 2026) and are held by a test ("graphics presets are locked"), so a changed one stops
  the deploy. For every new feature, model, effect or fix:
  1. No preset value changes unless the owner asks for that change in so many words. Then the table here,
     `src/game/Graphics.ts` and the test change together.
  2. Phones and tablets: **Medium is what holds 60 frames on a Galaxy S22, Low is half of Medium.** Neither
     gets sun shadows, lamps with real light or full-screen effects. What is new must fit in that: check a
     change that draws or works out more with `?perf=1`, and make it lighter rather than lower the preset.
  3. **High on computers stays as it is**: it is what a Mac starts on. Nothing new is added to its picture
     or taken from it by way of a preset.
  4. **Finer or heavier looks go to Ultra on computers only** (`fine`, `FineShading.ts`), never to the
     presets below or to phones.
  5. Something new that costs drawing follows the values that are there (`far`, `props`, `facades`,
     `lively`, `lamps`, ...) instead of a number of its own, and nothing asks for a preset by name.
- **Every preset stays distinct**: each value is at least that of the preset below,
  and view, shadow reach, detail and plants always rise, lamps too except from Low to Medium
  on phones, which have none (`npm test`).
- **Finer shaders of objects** (`src/game/FineShading.ts`, Ultra on computers): shadows are sharp where
  a thing touches the ground and softer further off, rough surfaces get relief from their own picture,
  body paint has a coat of clear lacquer, skin and cloth take light more softly. They are compiled only
  for Ultra; High and below run the shaders without them. About 2 to 4 ms a frame on an Apple M2 Pro.
- **Few draw calls on phones and tablets** (each costs the processor about 30 µs on a Galaxy S22, more
  than its triangles cost the graphics chip): blocks of houses are built and shown as squares of 92 m
  instead of 46 m, and map-wide batches are cut into squares of 220 m instead of 110 m (`WORLD.chunk`,
  `WORLD.cell`); facade detail follows the distance to a block's nearest houses, not its middle. A food
  stall seen from beyond 38 m is drawn as one mesh per material (shared by all stalls of a trade). A
  transparent material seen from both sides is drawn in one pass (`forceSinglePass`), and only what is
  shown has its place in the world worked out each frame (`SceneManager`). Computers keep the finer cut.
- **Measured on the device** (`src/ui/PerfOverlay.ts`): open the game with `?perf=1` for live numbers
  during play: frames a second, frame time and its worst, processor time split into simulation and
  drawing (and whether the processor or the graphics chip is behind), draw calls, triangles, pixels and
  how far the device has given way, vehicles and people, and averages over the time played. A tap copies
  them. Nothing is measured without it.
- **Fitted to the device** (`fitted`): whatever is chosen, shadows stay within the
  largest texture the device allows (and 4096 px under 8 GB, 2048 px at 4 GB or
  less), anisotropy within its limit, and ambient occlusion and glow are left out
  without high-range buffers or with 4 GB or less. With 2 GB or less textures
  shrink further.
- **Steady before fine** (`src/game/Smooth.ts`): Low has to run on every phone that can open the
  game, Medium at 60 frames on a Galaxy S22 (8 GB, Adreno 730), also once it has warmed up. Frames are spaced evenly (`FramePace`);
  60 a second at most on phones in Low and Medium, also on a 120 Hz screen, or the phone heats
  up and slows down. A device that falls behind gives way step by step (`Relief`): 30 steady
  frames when the processor is behind, fewer pixels when the graphics chip is (down to 0.5 of the
  preset's resolution on phones and tablets, 0.6 on computers), a shorter view last.
  All of it comes back when there is room. From 30, 60 is tried again once the processor needs under
  22 ms a frame (at 30 a phone slows its processor down, so it reads higher than at 60); a try that
  fails is given up within seconds, and the next one waits twice as long, at most 5 minutes.
- What cannot be seen costs nothing: buildings, vehicles and people beyond the haze are left
  out, whole blocks and vehicles out of the picture too unless they throw a shadow into it
  (`SceneManager.sees`, `World.cull`, `VehicleView.cull`), far vehicles are drawn in three pieces, people beyond `lively` move in every second or
  fourth frame. What they do is worked out the same.
- **Recommended** (`recommend`): from the name of the graphics chip, memory and
  processor cores, as far as the browser tells. That card carries the label
  "Disarankan". Browsers that do not tell get Medium. Phones get High from Adreno 740 up;
  Adreno 730 (Snapdragon 8 Gen 1, which slows down once warm) gets Medium. It is only a suggestion:
  every preset can be chosen on every device.
- A new player starts on High on a Mac with Apple's own chip, else on Medium, or on Low when that is recommended (weak or unknown
  phones, 4 GB or less). A preset once saved stays. Ultra is never chosen by itself.
- **Same game in every preset**: traffic, people, vendors, collision, how far
  people are seen, money and time never depend on it. Only plants nobody can bump
  into (weeds) are thinned; anything solid is always drawn within 45 m.
- Setelan shows a grid of four cards with the picture of `favicon.png`, softer for
  lower presets, and below it for the chosen one: its aim, the devices it suits,
  bars out of four for quality, graphics load, and battery and heat, and the
  warning that higher quality uses more battery and warms the device.
- Everything changes at once except textures, which are painted before play: they
  follow the next time the game is opened, and Setelan says so.
- Reflections show the sky, not the street. Master textures are the largest there
  are: Ultra shows them sharper, not larger.
- A new visual effect gets a value in the table for all four presets.
- **Every new object or 3D visual keeps the four presets working as they are**, on
  computer and on phone and tablet:
  - It takes its detail and reach from the preset in use (`GRAPHICS.now`,
    `GRAPHICS.view`), never from fixed distances of its own or a preset's name: a prop
    gets a range in `PropRenderer`, facade detail goes in the `detail` batch, textures
    go through `make()`, moving things follow `lively` and `GRAPHICS.view`.
  - It has a simpler form, or is left out, further off and on lower presets; anything
    solid stays drawn within 45 m in all of them.
  - The values of the presets, `fitted`, `recommend` and the resolution that drops by
    itself are not changed to make room for it. Too heavy: make the object lighter.
  - Look at it on Low, Medium, High and Ultra, switching while playing, and stay
    within the Medium budget (section 10).

---

## 10b. Weather

- BMKG's forecast for the kelurahan the attendant is in: the closest centre in
  `KELURAHAN` (`src/geo/GeoConfig.ts`) to their place on the map (`WorldFrame.geo`).
  A new start place needs its kelurahan added there (steps in section 3). Never the player's own
  location: no permission is asked.
- The forecast has steps of 3 hours; the one closest to now counts.
- Asked at the start of every shift (Mulai Jaga, Main Ulang, Main Lagi, a resumed
  shift), then after every 30 minutes **of play** (`WEATHER_EVERY`,
  `src/game/WeatherWatch.ts`); Jeda and the menu do not count. After a failure
  again in 2 minutes. Without an answer the day is fair and nothing is shown.
- Shown beside the clock and in Jeda: degrees and BMKG's own words
  (Cerah, Cerah Berawan, Berawan, Kabut, Hujan Ringan, Hujan Petir…); Jeda adds the
  kelurahan. Picture and rain are read from those words.
- Clouds, light, visibility, falling rain (`src/world/Rain.ts`, one draw call) and
  its sound follow it. The part of the day still follows the device clock.
  It changes nothing in the rules: traffic, prices and reputation stay the same.
- BMKG must be credited as the source: keep it in
  Tentang (not in Jeda). The game calls the address BMKG's published API redirects to, since
  browsers cannot follow that redirect; if the weather stops coming, look there first.

---

## 10c. Celebrations

- Four holidays dress up the street: **Natal, Idul Fitri, Imlek, Hari Kemerdekaan**.
  **Tahun Baru** (1 January) is only celebrated on the cover.
  The dates come from `https://tanggalmerah.upset.dev/api/holidays?year=<year>`,
  asked when the game opens; without an answer the list kept from last time counts,
  and without that it is an ordinary day.
- Each starts on its first date in the list (cuti bersama counts) and lasts
  (`LASTS` in `src/geo/HolidayClient.ts`), that first day included:
  Natal 5 days, Imlek 5, Kemerdekaan 2, Idul Fitri 14, Tahun Baru 1. When two overlap, the one
  that began last is shown. Days follow the device's calendar.
- The cover of the main menu gets an animation, no text: Natal a Christmas tree with
  presents and a Santa hat on the title, Imlek lanterns, Idul Fitri ketupat,
  Kemerdekaan red and white pennants, all 3D models with real light and shadows
  (`src/ui/CoverArt.ts`, `CoverModels.ts`); Tahun Baru fireworks (`Fireworks.ts`).
  Its canvas is separate from the game's and is released once the menu closes;
  30 frames a second on phones; a still picture with less motion (then no fireworks).
- What changes in the street (`src/world/Festive.ts`):
  - half the street banners, two in three on buildings, and the billboards carry greetings;
  - power poles and street lamps get ornaments, with strings between the poles and
    across the narrow streets;
  - umbul-umbul in the day's colours, and more of them on the main roads;
  - a centrepiece on wide pavements, in parks and at the lot: Christmas tree, bedug,
    kumquat tree with lanterns, or panjat pinang; at the lot it stands beside the
    parking post, Imlek's on the very spot of the Christmas tree;
  - the shift opens with a greeting.
- Only looks: traffic, prices and reputation stay the same. Everything that
  stands there on an ordinary day keeps its place.
- To see one on any day, open the game with `?perayaan=natal`, `lebaran`, `imlek`,
  `merdeka` or `tahunbaru`.
- What they are made of: one shared material, `decor` (`src/world/DecorSkin.ts`), with a
  stack of 18 painted pictures: pine needles, foil, gift wrap, satin, woven palm leaf,
  lantern paper, wood, drum hide, roof tiles, cloth, leaves, red envelopes, palm trunk,
  glazed pot and so on. The picture gives colour and relief; lanterns, stars and
  crescents glow after dark. `made(get, 'wood')` picks one. They are 256×256
  (128×128 in light mode) and only painted on a celebration.
- Decorations must fit the budget in section 10.
- Keep the credit for the dates in Tentang.

---

## 11. Audio

- Engine, horn, whistle, coins, parked chime, bin bang, ambient street, rain.
- **Everybody on the street has a voice**; only the attendant has none. Whatever
  stands in a speech bubble is also said aloud, in the language of the game, and
  the bubble stays until the words are out. Six voices (`src/audio/Voices.ts`),
  chosen by the figure that is seen:
  | Voice | Who |
  |---|---|
  | boy, girl (12) | the two children |
  | man, woman (35) | sellers, riders, all drivers, other adults; officers are men |
  | grandpa, grandma (75) | the elderly on foot, and the driver of a private car when that is who gets out of it |
- A driver is one person (`driverLook`): the same in the saddle, on foot and in
  their voice. A driver in traffic whom nobody has seen on foot sounds 35.
- Drivers ask for a place on arriving and say a word on paying. Someone passing
  within 3.6 m says a word every 9-23 s, the same person at most every 90 s
  (`src/game/SmallTalk.ts`).
- **Every new person gets a voice, always**: whenever someone is added (selling,
  walking, driving, riding, on patrol or anything else), in the same change:
  1. give the model its voice in `BY_MODEL` (`src/audio/Voices.ts`), by the
     person's sex and age, from those above;
  2. give them something to say, in Indonesian and in `src/i18n/en.ts`, and add
     the lines to `voiceLines()` for every voice that can say them;
  3. show it in a bubble and say it through `onSpeak` (`WorldSession.say` does both);
  4. run `scripts/make-voices.py` and keep the new files in `public/voice`.
  `npm test` fails for a model without a voice and for a listed line without a
  recording.
- Heard from where the speaker is, up to 42 m; at most three people at once;
  someone's new words replace their old ones.
- The voices are made once on a computer with an AI speech model (Supertonic 3) by
  `scripts/make-voices.py` into `public/voice`: one file per voice and language
  plus `index.json`. Nothing is synthesised while playing. **After adding or
  changing a spoken line, in either language, run it again**; `npm test` fails for
  a line without a recording. Files are fetched when a shift starts; until then,
  or without a connection, there are only bubbles.
- **Drivers sound the horn only after standing stuck for 8 s**, and again every 8 s
  (`CONFIG.hornAfter`, `hoot` in `GameApp`): not when bumped, dazzled or leaving
  angry, nor while waiting for the attendant. The attendant's own horn sounds at will.
- **At a petrol station drivers understand**: whoever is in the line lets the attendant's
  vehicle in from the side and waits behind it, and nobody held up by it or by that line
  honks, shouts or goes round (`TrafficVehicle.lets`, `WorldSession.understands`).
- **Others never block each other for long** (`CONFIG.stuck`): vehicles, people on foot and carts. Behind somebody
  who stays (parked at a stall, the end of the line for the lot, a person, a cart, a ring of vehicles all waiting for each other) a driver goes
  round after 2 s, without the horn; with no way round they roll slowly on through after 6 s, and
  nothing breaks. A cart does the same after 8 s if it cannot turn. A vehicle leaving a stall does not wait for whoever
  stands behind it. Kept out of this: the attendant and what they drive (never driven through; a vehicle they left in the road
  after 40 s), the line for the lot, where customers wait for the attendant, and the line at a pump.
- **After the third horn (`CONFIG.fedUpAfter`) a driver held up by the attendant has had enough**: shouts at whoever is
  in the way (`FED_UP` in `Remarks.ts`, in a bubble and out loud) and goes round them
  (`Mover.goRound`): backs up if there is no room to turn, swings out, right before left, and
  comes back into the lane past them. Never into oncoming traffic, a person, anything fixed or the sea,
  and only two wheels over a pavement. With no way past, the driver waits and goes on shouting. In a line at a pump
  nobody does this.
- Horns are recordings too (`public/sfx`), for the attendant and traffic
  alike: `bicycle.mp3` for bicycles (its first ring), `truck.mp3` for trucks and
  buses (more than four wheels, `heavy`), `car-bike.mp3` for everything else.
  Pressing again restarts the attendant's own.
- Street sounds are heard only while a shift is being played: not in the menu, on
  the loading screen, in Jeda, on the result, in another tab, or after leaving the
  page. They stop at once and nothing is finished later (`setActive` in
  `AudioManager`, checked every frame in `GameApp`). Only button clicks and the
  result tune go to `master`; every other sound goes through `world` or `bed`,
  which are shut outside play.
- Everything stops instantly on pause and resumes after.

---

## 11b. Languages

- Indonesian or English, with the ID/EN switch at the top right of the cover.
  It changes at once, without loading the map again.
- Which one: `?lang=id` or `?lang=en` in the address, else the last choice
  (`pas.lang`, shared with `/about-game`), else Indonesian. The browser's own
  language is not used: many players here have an English browser, and search
  engines should index the game in Indonesian.
- The Indonesian text is the key. Code writes `t('Lompat')` or
  `t('Tagih {x}', { x })`; `src/i18n/en.ts` holds the English. Text in
  `index.html` is found by itself. Speech bubbles are translated where they are
  shown (`HUD.bubbles`), so vendors and drivers keep plain Indonesian lines.
- Text that stays on the page while the language changes goes through
  `label(el, () => t(...))` or `onLanguage(...)`.
- A text without English fails `npm test`.
- Money reads `Rp 2.000` in Indonesian and `Rp 2,000` in English.
- Signs, banners and carts painted in the street stay Indonesian, as do names.

---

**Every button is glass** (`src/styles/glass.css`, loaded last): one plain see-through colour, what is
behind it blurred, a bright rim lit from above. Never stripes or a gradient. Orange = main choice or chosen,
red = cannot be undone. The buttons over the running game on phones are see-through without the blur, which
would be worked out again every frame. The line "Pelajari lebih lanjut" about Pasang is not glass.

## 12. Saving

| Key | Store | Holds |
|---|---|---|
| `pas.settings.v1` | localStorage | Settings (quality low/medium/high/ultra, sensitivity, volume, …) |
| `pas.player.v1` | localStorage | The player and the game in progress (`PlayerSave`, below) |
| `pas.holidays.v1` | localStorage | This year's public holidays, for days without a connection |
| `pas.lang` | localStorage | Language, `id` or `en` |
| `pas.maprest.v1` | localStorage | When the map servers may be asked again after a rate limit |
| `parkir-map-v2` | Cache API | City maps, and tiles from outside Jakarta |
| `parkir-app-v1` | Cache API | The game's own files, for offline play (phones and tablets) |

At the start every `pas.*` key not in this table is removed (`SaveManager.pruneOld`), and so are old
`parkir-osm-*` / `parkir-map-*` caches. Each key keeps its `.v1` until what it holds changes so much that
an older save would be misread: then raise its number, and the old one is cleared by itself.

**`pas.player.v1`** (`PlayerSave` and `LiveShift` in `src/game/SaveManager.ts`), one JSON object:

| Field | Holds |
|---|---|
| `hairStyle` | The haircut from the barbershop: an id of `HAIRCUTS`, or `none` (default) |
| `hairColor` | Its colour: an id of `HAIR_COLOURS`, `black` by default |
| `name`, `outfit`, `hat`, `mix`, `minutes` | Name, outfit id, whether its hat is on (only a vest can go without), the pieces when they are of several outfits (else null), shift length last chosen (0 = Tanpa batas) |
| `summary` | The player's results: `bestRevenue` (most money of a timed shift, target bonus included) with its `category` ("5 min", "10 min", "15 min" or "30 min"), `lastRevenue`, `lastRating`, `totalSessions`, `reputation`. All 0, no category and reputation 50 until a shift is finished. The menu shows "Rekor Diri Sendiri: Rp 1.250.000 (5 menit)" with a gold medal before it, hidden at 0. Casual play never sets the best. It outlives the game: a new game and Hapus data tersimpan keep it, an uploaded file replaces it. Older versions kept it in `pas.summary.v1`: moved here once at the start (`moveSummary`), then that key is removed; a best from there has no category |
| `location` | Id of the place last played |
| `savedAt` | When it was written (ms) |
| `shift` | The game in progress, or null: place (`location`, `city`, `lot`, `x`/`z`/`heading`, `lat`/`lon`), time (`timeRemaining`, -1 = casual; `elapsed`), money (`revenue`, `transactions`), `reputation`, `risk`, `incidents`, what the attendant has and is (`blood`, `stamina` 0..1 with `spent` while out of breath, `smokes`, `flashlight`, the clothes they have: `fullAttire`, outfit ids, and `separateOutfit`, single pieces as `<part>:<id>`, both empty by default; older saves hold both in one list, `clothes`, split when read: `packClothes`, `unpackClothes`), `pin`, `spot`, and the vehicles taken (`loans`: `key`, `type`, `brand`, colour, plate, place, `ridden`, `fuel`, `hits`) and the public transport they are riding in (`ride`: vehicle, place, `metres`, `pump`, and of an angkot its `line`: the rest of its way, stops so far, the one to get off at) |

Everything read back is checked (unknown ids, wrong types and missing numbers fall back to the
default), so an old or broken save never breaks the game.

**Rule: whenever the attendant (the main character) gets a new state or element — something they carry
(an item, a tool, a stash of something), a meter, a look, a skill, a vehicle detail — it gets a field in
`pas.player.v1` in the same change.** Do all of this together:
1. Add the field to `LiveShift` (it belongs to the game in progress) or to `PlayerSave` (it belongs to
   the player across games, like name and outfit), optional (`?`) so older saves still load.
2. Write it in `GameApp.saveLive` (or `SaveManager.saveCharacter`), and read it back in
   `GameApp.resumeShift`, checking it (type, range) and falling back to the default when absent.
3. Add it to the table above, and to `readExport` for uploaded files.
4. Check: change it in a timed shift, refresh, and see it come back; then do the same with Tanpa batas,
   and there also with Lanjut Main after closing and opening the page again.

---

## 12b. Search (SEO and ads)

- Titles, descriptions, share tags and JSON-LD sit in the head of `index.html`
  and of the landing page `about-game.html` (`/about-game`), which holds both
  languages with an ID/EN switch (`?lang=id`, `?lang=en`; else the last choice,
  else the browser's language). Change both languages together. The two former
  page addresses redirect to it (`public/_redirects`).
- Full addresses come from `%SITE%` (`vite.config.ts`): `SITE_URL`, else
  Cloudflare's `CF_PAGES_URL` without its build prefix. The build then also writes `sitemap.xml` and `robots.txt`.
- The questions (FAQ) of `about-game.html` also explain saving, export and upload (`.pkr`) and installing, in both languages. Whoever changes one of
  those changes the answers too. The JSON-LD holds exactly the questions and answers on the page (a test compares them).
- Only true claims, in text people can see: no hidden keywords, invented
  ratings or player numbers, and no real brand names.
- `public/cover.png` is also the picture shown when a link is shared.
- Ad texts and keywords: `docs/SEM.md`.

---

## 13. Working rules for changes

1. Keep `npm test` passing and `npm run build` clean (TypeScript strict).
2. Test in a real browser: start a shift at each location and check the
   console stays free of errors.
3. Follow the light gameplay rules (section 10) for any texture or map work.
4. Spawn and remove anything visible only out of view.
5. In-game text in Indonesian with its English in `src/i18n/en.ts` (section 11b); English for code and docs.
6. Original names only for brands and vehicles (Toyoda, Hondo, Indomerat, …).
7. Update this file when a rule, price or number changes.
8. A new location: follow the steps in section 3 (`LOCATIONS` and `KELURAHAN`).
9. A new real place: follow "Famous places" or "Well-known buildings" in section 9.
10. A new object or 3D visual: keep all four graphics presets working as they are (rules in section 10a).
