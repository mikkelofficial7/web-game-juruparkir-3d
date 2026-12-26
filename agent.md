# agent.md: how "Dua Ribu Bang: Jukir Simulator" was made

A browser game about a Jakarta street parking attendant (*juru parkir*, or
*jukir*), built by one person directing an AI coding agent in plain language.

Play it: <https://juru-parkir-game.netlify.app/> (laptop or desktop, with a keyboard)

## What is in this file

1. [The full prompt](#1-the-full-prompt): one detailed prompt that describes
   the finished game. Give it to a coding agent to build something like it.
2. [The session, prompt by prompt](#2-the-session-prompt-by-prompt): what was
   really typed, in order, and what came out of it.
3. [What went wrong, and what fixed it](#3-what-went-wrong-and-what-fixed-it)
4. [How to prompt an agent for a game like this](#4-how-to-prompt-an-agent-for-a-game-like-this)
5. [What was left out](#5-what-was-left-out)

Good to know before reading:

- The game was **not** made with the prompt in part 1. It grew out of the many
  short prompts in part 2. Part 1 was written afterwards, from those prompts,
  the project's rule book (`RULE.md`) and the code.
- A first, unfinished version of the project already existed when this record
  starts. The prompts that made that version are not in it.
- An agent will not give the same game twice. Expect to play, look and correct,
  as part 2 shows.

---

## 1. The full prompt

````markdown
# Role

You are a senior game developer who knows TypeScript, three.js and real-time
graphics. Build the complete game described below. Work in small steps. After
each step run the tests and the build, open the game in a real browser, look at
screenshots, and fix what looks or behaves wrong before going on. Report
honestly what you checked and what you could not check.

# The game

"Dua Ribu Bang: Jukir Simulator": a third-person 3D browser game. The player is
a juru parkir (street parking attendant) on real Jakarta streets built from
OpenStreetMap. They direct cars and motorbikes into bays, make sure they stand
straight, collect the parking money, and keep things calm enough that the
authorities do not raid the car park.

- All text in the game: casual Jakarta Indonesian. Code, comments, docs: English.
- No account, no backend, no API keys, no analytics.
- Models, textures and sounds are made in code. The only downloads are the map
  data and the picture on the menu.

# Tech

- TypeScript (strict), three.js, Vite. HUD and menus in plain DOM and CSS.
- Web Audio for sounds, the browser's speech synthesis for voices.
- Tests with Node's built-in test runner. Keep map and simulation code free of
  three.js so that it runs headless in the tests.
- Static hosting on Netlify: `npm run build`, publish `dist`.
- Folders: `app` (states, loop), `geo` (map data, roads, choosing the site),
  `sim` (layout, paths, collision, parking check), `game` (rules, traffic,
  people, player, camera, input, money, saving), `world` (everything drawn),
  `audio`, `ui`, `styles`.
- Write a `RULE.md` with every rule, price and number, and update it in the same
  change whenever one of them changes.

# Places and map

- Three starting streets: Kemang (Jaksel), Cengkareng (Jakbar), Kelapa Gading
  (Jakut). Keep all coordinates in one file.
- Ship each start area as a snapshot with a 500 m radius. Never ask the public
  map server for the start area.
- Load no map until the player picks a street.
- The world does not end there: load more map in 400 m tiles as the player
  walks, one request at a time, cached in the browser, dropped again beyond
  900 m. Use several Overpass mirrors, rest one that fails, and tell the player
  politely when the map server is busy.
- Place a car park of about 44 x 26 m, with a minimarket, on suitable land along
  the chosen street. It has perpendicular, angled, parallel and motorbike bays.
- Credit OpenStreetMap contributors.

# Before a shift

- Main menu: a permanent cinematic cover behind it, a 4-second seamless loop
  (dusk, wet street, an attendant seen from behind against headlights, a thin
  elegant title). It must feel like a console game cover, not a cartoon. Keep it
  under 3 MB, never stretch it, and show a still for people who prefer reduced
  motion.
- One big "Mulai Main" button. Under it a row of three see-through tiles with
  icons: Setelan, Kontrol, Tentang. The chosen street is shown with a link next
  to it to change it.
- Buttons are orange, 25% darker at rest, full orange on hover. Cancel buttons
  are grey. Every popup closes with its button, Esc, or a click outside it.
- Character panel: a name (at least 3 characters), a shift length and an outfit.
- Shift length: 5, 10, 15 or 30 minutes, or no time limit.
- "Mulai Jaga" shows a black screen with a progress bar for 3 seconds. Then the
  shift starts with the attendant leaning on the parking booth.
- Keyboard only: phones get a notice instead of the game, also in "desktop
  site" mode. A tablet may play once a real key is pressed. The window must be
  at least as wide as it is high, and at least 640 x 480. Until all that is
  true, do not download the game code.

# The attendant

- One man in every outfit: middle-aged, broad, a round belly, thick neck, arms
  and calves, short brown hair, stubble.
- Versi Rompi (vest in Oranye, Biru or Hijau Stabilo): over a grey T-shirt,
  khaki cargo shorts, sneakers, with a light stick.
- Versi Resmi (Satpol BB, Satpum, Dinas Berhubungan, Tantara): long trousers, a
  peaked service cap, a baton. Satpol BB's shirt is #827E60. Tantara wears
  camouflage in #04360E and #3B4D3C.
- Versi Kostum Spesial (Pemudi Oranye, FDR, GRID JAYA): long trousers and a
  small hand flag split diagonally in red and orange, no bigger than the light
  stick. FDR and GRID JAYA wear a red peci.
- Lettering on dark clothes is light.
- Everything worn follows the body: strips, pockets, badges, lettering, straps
  and bags curve with it and move with it. Nothing floats or sticks out.
- All emblems and club names are invented. Never copy a real organisation's.

# Controls

| Key | Action |
|---|---|
| W A S D or arrows | Walk |
| Shift | Run |
| Space | Jump, also onto low things such as stools and benches |
| Mouse, wheel | Look, zoom |
| R | Camera back behind the attendant |
| E | Always a parking action: direct, collect, ask to re-park. With nothing to do: whistle and wave |
| E held | Talk a driver into the bay |
| Q | Choose another bay |
| P | Everything else: buy food, sit, lean on a tree, pole or wall, kick a bin |
| Esc | Pause |

"Press ESC to pause" stands in the bottom right corner as plain white text.
There is no fullscreen mode.

# Parking

- A customer arrives, waits to be directed, drives in, parks, walks to the shop,
  comes back, waits to pay, and leaves.
- A new customer comes every 5.5 to 10.5 seconds, at most three in the queue.
- Drivers differ in skill. Check the result for real: inside the lines,
  straight, touching nobody. If it is crooked, the player can have it redone.
- A driver waits only 10 seconds to pay and then leaves without paying.
- Reputation starts at 50 out of 100: good park +2, perfect park +3, crooked -2,
  paid +2, sent away -1, unpaid -4, angry exit -6.
- Raid risk: angry exit +26, unpaid +10, crooked +4, and it falls slowly while on
  duty. At 100 the car park is raided and the shift ends.
- More than 7 m away from the car park, it becomes free parking: timer and
  reputation are hidden, drivers park by themselves, pay nothing, and say so out
  loud ("Wah, parkir gratis nih!").
- The same collecting works at food stalls and at every other parking area on
  the map.
- Traffic must never lock up. Test it: no car may stand still for more than 100
  seconds.

# Money (rupiah)

- Fees: bicycle 1.000, motorbike 2.000, small car 4.000, family car 5.000, SUV
  6.000, large SUV 7.000. Good and quick work earns tips.
- Targets come one at a time; the next appears when the one before is reached:

| Shift | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| 5 min | 25.000 | 30.000 | 35.000 | 40.000 | 50.000 | 80.000 |
| 10 min | 30.000 | 35.000 | 40.000 | 50.000 | 60.000 | 90.000 |
| 15 min | 35.000 | 40.000 | 45.000 | 55.000 | 65.000 | 95.000 |
| 30 min | 45.000 | 55.000 | 65.000 | 75.000 | 85.000 | 115.000 |

- Bonus at the end: 20% of the highest target reached.
- Without a time limit there is no target, and money does not decide the result.
- Food is paid from the money collected: "Beli <makanan> seharga <harga>". Give
  every item a realistic Jakarta price (bakso 15.000, nasi goreng 18.000, sate
  25.000, jamu 5.000). The seller stops, turns, waves and says "Terima kasih
  sudah beli".
- Shop counters sell a few edible goods the same way.

# HUD

- The device's real time with weekday and part of the day: Pagi, Siang, Sore,
  Malam.
- The money collected, and under it a stopwatch: a ring that empties, green,
  then amber in the last minute, then red and pulsing in the last 30 seconds.
- The current target, reputation and risk.
- The player's best result is called "Rekor Diri Sendiri".

# Street life

- About 13 vehicles on the real roads, driving on the left, more than half of
  them motorbikes.
- A fleet of about 80 vehicles in the proportions of models seen on Indonesian
  roads: scooters, bicycles, hatchbacks, MPVs, SUVs, pickups, trucks, buses.
  Real sizes, invented names. Heavy vehicles stay on the bigger roads.
- Fifteen fixed characters on the street, not random clothes: ten walkers of all
  ages, three riders, two sellers. Walking and running must look natural.
- People keep going forward, pass poles and trees without touching them, sit on
  benches, and leave wet footprints for 3 seconds after walking through water.
- Thirty kinds of street seller push their own Indonesian cart (gerobak): bakso,
  sayur, siomay, mie ayam, gorengan, sate, nasi goreng, bubur ayam, roti, tahu
  bulat, cilok, es krim, buah, batagor, gas LPG, air galon, ketoprak, martabak,
  tahu tempe, jamu, cendol, es kelapa, telur gulung, pempek, mainan, rongsok,
  ikan, jagung rebus, kerupuk, sol sepatu. Each calls out every 2 to 6 seconds.
- The hawker's voice: deep, warm, a little raspy, relaxed, with natural pauses.
  Not a newsreader, not theatrical.
- Food stalls are open with a seller, or show a TUTUP board. Only open ones have
  a table. Cars stop there, and people eat.
- Police and army pass at irregular times, in vehicles and on foot.
- Walk into a person: they are startled and step aside. Walk into a car: it
  stops and honks until the player moves away.
- Nothing appears or disappears in the player's view.

# Look

- Aim for a real Jakarta street: patched asphalt, rain-streaked walls, rusty
  sheet metal, tangled wires, open drains, banners, window bars, parked bikes.
- Daylight in the morning and at noon, dusk from 15:00, night from 18:00, by the
  device clock. After dark, shops, windows and street lamps light up.
- Signs are playful, altered versions of familiar names. No real logos.

# Performance

- It must run smoothly on an ordinary laptop with a 5 Mbit/s connection.
- Paint textures on a canvas at start-up or work them out in a shader. Repeat
  props with instancing. Draw far things simply or not at all.
- Spread heavy work over several frames so that nothing hitches.
- Have a light mode for weak devices and Data Saver.

# Sound

- Engines, horns, whistle, coins, chimes, street noise, voices.
- The street is heard only while a shift is being played. In the menu, on the
  black loading screen, on pause, on the result, in another tab and after
  leaving the page there is silence at once, and nothing is finished later. The
  browser's speech runs outside the audio engine: cut it separately.

# Saving

- Refreshing the page during a shift resumes it: place, time, money, reputation.
  Clear old cached map data at the same time.
- Remember settings, street, name, outfit and best result.
- Restarting or leaving a running shift asks for confirmation.

# Search and sharing

- Titles, descriptions, share picture, structured data, sitemap, and one about
  page with an Indonesian/English switch. Claim only what is true.
- Two 10-second trailers filmed in the game: 1080 x 1920 and 1920 x 1080.

# Rules for your work

1. Find the cause before you fix something, and measure it when you can.
2. After a visual change, look at it from the front, the side and the back.
3. Test in a real browser, not only with simulated parts.
4. Add a test for every bug that could come back.
5. Commit after each finished feature, with a message that says what changed.
6. Look at what you are about to commit. No reference pictures, no secrets.
7. Never publish anything or spend money without asking.
````

---

## 2. The session, prompt by prompt

The prompts below are quoted as they were typed, spelling included. Square
brackets mark something that was taken out. The line under a prompt says what it
led to. "mc" is the main character, "npc" everyone else.

### Getting it to run, and the first street life

**1.**

> Fix what's missing until can be run in browser

→ The unfinished project ran in a browser.

**2.**

> make it support run directly in netlify

→ Build settings, headers and redirects for static hosting.

**3.**

> yes

**4.**

> make npc person run and walk more natural and smooth like real person

→ First new walk and run cycles.

**5.**

> After that: support these npc person (along their identical “gerobak”) and randomly every 2-6 second shoutout their product:
> 1. Tukang Bakso
> 2. Tukang Sayur
> 3. Tukang Siomay
> 4. Tukang Mie Ayam
> 5. Tukang Gorengan
> 6. Tukang Sate
> 7. Tukang Nasi Goreng
> 8. Tukang Bubur Ayam
> 9. Tukang Roti Keliling
> 10. Tukang Tahu Bulat
> 11. Tukang Cilok
> 12. Tukang Es Krim
> 13. Tukang Buah
> 14. Tukang Batagor
> 15. Tukang Gas LPG
> 16. Tukang Air Galon
> 17. Tukang Ketoprak
> 18. Tukang Martabak
> 19. Tukang Tahu Tempe
> 20. Tukang Jamu
> 21. Tukang Cendol / Dawet
> 22. Tukang Es Kelapa
> 23. Tukang Telur Gulung
> 24. Tukang Pempek
> 25. Tukang Mainan Anak
> 26. Tukang Rongsok
> 27. Tukang Ikan
> 28. Tukang Jagung Rebus
> 29. Tukang Kerupuk
> 30. Tukang Sol Sepatu

→ 30 trades, each with its own cart, calls and trade sound.

**6.**

> i mean modify walking and running style also

→ Posture and stride changed too, not only the speed.

**7.**

> when main character and other npc person running, looks so goofy. Fix it!

→ The run was rebuilt: lean, arm swing, foot contact.

**8.**

> after that, change keypad "Space" to for jump

→ Space jumps.

**9.**

> now make every foodstall (e.g bakso pak min) has seller (put randomly) and for those that no seller standing, show board "tutup"

→ Stalls have a seller, or a TUTUP board.

### A map without an edge

**10.**

> make gameplay map not limited to selected area (first selected area only for starting point)

→ See the next prompt.

**11.**

> make gameplay map not limited to selected area (first selected area only for starting point). Is it possible to extract dynamically every reach edge radius?

→ The agent explained how the map could be loaded in tiles, and asked before doing it.

**12.**

> yes do it and change also from 320 to 500m radius

→ Map tiles load as you walk; start areas grew to 500 m.

**13.**

> after that,
>
> for NPC seller voice implement this: A deep, warm, masculine Indonesian voice resembling a real traditional Indonesian street hawker (pedagang keliling).
> The voice should have a naturally low-pitched, slightly raspy, mature tone with authentic Indonesian pronunciation and a casual everyday speaking style.
> Speak with a relaxed, human-like rhythm, natural breathing, subtle pitch variations, and realistic pauses. Use an informal Indonesian conversational accent, not a formal news presenter or professional announcer voice.
> The voice should sound like someone walking around an Indonesian neighborhood selling food, projecting their voice naturally to attract customers from a distance.
> Avoid robotic TTS characteristics, excessive enthusiasm, artificial smoothness, exaggerated shouting, and overly theatrical delivery.
> Prioritize realistic human imperfections, organic vocal texture, natural intonation, and authentic Indonesian street atmosphere.

→ Hawkers got a low, unhurried voice with breaths and pauses.

**14.**

> when gameplay began and page refresh, do not reset to first page but for rendering openstreet map from background

→ A refresh resumes the shift and rebuilds the map in the background.

**15.**

> make npc and main char cannot penetrate gate. When char jumps, can climb some short objects e.g chair, grass, etc

→ Gates are solid; low things can be climbed.

**16.**

> for the outfit, if outfit is dark color then text color must be white/light color

→ Lettering turns light on dark outfits.

**17.**

> commit and push

### Free parking, pause and the P key

**18.**

> make by default every parking area that no parking master, is free parking: remove timer and reputation indicator. Make running vehicle parking run as is without main char intervetion.

→ Away from the car park, drivers look after themselves for free.

**19.**

> change "Leaving the lot (more than about 15 m from its edges)" to 7 m only

→ Changed to 7 m.

**20.**

> when parking in free mode, add NPC person shoutout to some rethorical words e.g "wah parkirnya enak nih gratis"

→ Drivers remark on the free parking.

**21.**

> when user press "E" button, always show act parking

→ E always does something about parking; with nobody there, a whistle and a wave.

**22.**

> when in fullscreen mode and press "esc" do not show jeda popup

→ Done, and dropped later together with fullscreen.

**23.**

> when in gameplay mode and refresh page not only re-render openstreet map but clear some cache so web will run smoothly

→ Old cached map data is cleared on a refresh.

**24.**

> remove "P" keypad functional. Add wording "press ESC to pause" in bottom right corner

→ P no longer paused.

**25.**

> wording "press ESC to pause" shown only plain white text without button style

→ Plain white text.

**26.**

> i see some npc vehicle/person suddenly missing in some areas (probably cause of openstreet map re render). Is it possible to prevent it?

→ Things are now removed only out of view.

**27.**

> after that when jeda popup shown, pause all game movement and voice

→ Pause freezes everything.

**28.**

> make main char first appear 10 m from parking area

→ Start point moved. Later replaced by leaning on the booth.

**29.**

> disable fullscreen game mode

→ Fullscreen removed.

**30.**

> make main char and npc people support sit in bench and other sitting area

→ Benches and stools can be used by everyone.

**31.**

> for non parking related action (e.g: sitting) press "p"

→ P became the key for everything except parking.

**32.**

> add "p" key to support: lean on trees and building, hit trash bin

→ Lean and kick added.

**33.**

> when jeda popup show, i still can hear voice from npc. Fix it!

→ The audio engine is suspended on pause. It was not the last word: see the end.

**34.**

> commit and pusj

### Water, patrols, textures, bumping into things

**35.**

> add more natural texture for pole, tree, etc

→ Bark, rust and paint on poles and trees.

**36.**

> when main char/npc people pass trench/water area, make 3 second wet step sign

→ Wet footprints that fade after 3 seconds.

**37.**

> make every parking areas in this open street map can be access when gameplay begin.

→ Every mapped parking area has bays and vehicles.

**38.**

> when run/walking in water, show small watersplash

→ Splashes and ripples.

**39.**

> prevent npc vehicle/person appear from middle in gameplay (so it will not suddenly appear)

→ Everything also appears only out of view.

**40.**

> add more natural texture for all vehicle

→ Paint, dirt, glass and lights on vehicles.

**41.**

> add npc police and army (both vehicle and person). Time show is irregular and random

→ Patrols at irregular times.

**42.**

> set up main car cannot penetrate npc vehicle and person. if main char hit npc person, add surprise gesture and dodge it. If main char hit vehicle, vehicle stop and press horn (not moving until mc move)

→ Startled people step aside; bumped cars stop and honk.

**43.**

> after finish commit and push

**44.**

> make a rule every textures and openstreet map rendered, ensure support light gameplay so it will reduce lagging for middle speed internet

→ Became the "light gameplay" section of the rule book.

**45.**

> add texture also for all selling cart. The cart design must follow real indonesian cart

→ Painted wood, checker plate and hand-lettered signs.

**46.**

> set up every npc person can dodge pole and tree when walking/running

→ Walkers steer round posts.

**47.**

> i think cart wheel still show black only

→ Spokes, rims and hubs.

### Food, other car parks, new streets

**48.**

> make every open street hawker or foodstall can possibly car vehicle to park and dine in there (if any dine in table set up) and main char can collect parking money from there too

→ Cars stop at stalls, people eat, the money can be collected.

**49.**

> for your question "Do you mean each one becomes a working lot you can walk to and run, with cars parking there? Or something else?". What i mean is main char can collect as-is parking logic if main char meets other places with parking area

→ The same collecting works at every parking area.

**50.**

> add logic when main char attach food cart he can buy food. Use word "Beli <nama makanan> seharga <harga makanan>". After mc buy it then reduce collected money for pay it. Help me decide realistic indonesia food price (harcoded for every menu)

→ Buying food with the money collected, with a price for every item.

**51.**

> change all location option to: Kemang - Jaksel (Jl. Kemang Raya [address shortened]), Cengkareng - Jakbar (Jl. Nurul Amal Raya [address shortened]), Kelapa Gading - Jakut (Jl. Boulevard Raya [address shortened])

→ Three new starting streets.

**52.**

> for buying, use key "P"

→ P buys.

**53.**

> afer that add logic game cannot be start if character name is below 3 digit. After that create very detail RULE.md for all logic of building this game include price definition, techstack, game rule & feature, etc. [one sentence naming a tool removed] After that push and commit.

→ Name rule added and `RULE.md` written.

**54.**

> when mc buy food, make seller stop and shoutout "Terima kasih sudah beli" with waving hand gesture

→ Sellers stop, turn, wave and say thanks.

**55.**

> add more texture for other part element in this game e.g door, gate, etc to closest to real

→ Doors, gates and shutters painted.

**56.**

> when bench has npc sitting and still has space, make mc can sit beside the npc. Let mc lean to all poles too

→ Benches seat three; every pole can be leaned on.

**57.**

> if food hawker is close, do not show dine in table (only show when open)

→ Tables only at open stalls.

**58.**

> show error "area ini belum bisa dimuat ulang"

→ The map server was failing: a working mirror and better retries were added.

**59.**

> round plant look goofy. Add detail for it

→ Leafy bushes with flowers and pots.

### People, prices, timers and targets

**60.**

> for mc and npc person, is it possible to create more human look as natural as possible?

→ Faces, hair, hands and cloth in more detail.

**61.**

> make when npc waiting to give parking money to mc, suddenly leave are with no pay anything after waiting 8 second

→ Drivers stop waiting to pay.

**62.**

> change to waiting 10 second

→ 10 seconds.

**63.**

> add texture to parking post too

→ Steel, stickers and rust on the booth.

**64.**

> after that commit push

**65.**

> when mc/npc walking in pedestrian area, their foot drown

→ Walkers stand on the raised pavement.

**66.**

> see a.png, prevent mc to penetrate the area. Add detail texture for the element too. make mc can buy the product there (for price you decide best, only for some edible brand)

→ Shop counters are solid and sell a few snacks and drinks.

**67.**

> after that push hand commit

**68.**

> below input character name, add game timer option (choose 1): 5 minutes, 10 minutes, 15 minutes, 30 minutes, no timer). This timer will affect as it collecting money

→ Shift lengths added.

**69.**

> for timer game, show below collected money with real intuitive timer look

→ A stopwatch ring under the money.

**70.**

> for time in left side, show real device time with separation of morning, day, evening, night

→ Real device time.

**71.**

> for shift clock, display beside time

→ Moved beside the clock.

**72.**

> no i mean for sabtu . malam

→ Moved back: only weekday and part of the day belong beside the clock.

**73.**

> for walking foodcart, make can walk dodging all blockers (e.g pole, trash bin, etc)

→ Carts avoid obstacles. The jerking came back later: see the end.

**74.**

> when evening and night, set sky is dark. others is as-is light sky

→ Dusk and night skies.

**75.**

> when user choose no limit time, target fee will not affect game play retry or not

→ No target without a time limit.

**76.**

> Set target money for selection time shift:
> - 5 min: 25000, 30000, 35000, 40000, 50000
> - 10 min: 30000, 35000, 40000, 50000, 60000
> - 15 min: 35000, 40000, 45000, 55000, 65000
> - 30 min: 45000, 55000, 65000, 75000, 85000
> every each second, third, etc target money always set when previous target reach first

→ A ladder of targets, one at a time.

**77.**

> in first page, sky condition read current time also

→ The menu sky follows the clock too.

**78.**

> add sixth target money of each is each previous target money + 30000

→ A sixth target.

**79.**

> rename game name to "Dua Ribu Bang: Jukir Simulator"

→ New name everywhere.

**80.**

> where to write last "Rekor" value?

→ The agent answered that it is stored in the browser and shown on the menu.

**81.**

> commit push

### The city and the fleet

**82.**

> now make every 3d blend detail city from open street map includes all assets (car, person, cart, etc) closest to real city condition 90% but still categorized medium shader for running on medium internet connection.

→ Weathered streets, new trees, wires, banners and night lights, within a drawing budget.

**83.**

> after that, change render open street map from first time load to after user click one of location

→ No map is loaded before a street is chosen.

**84.**

> after that, when rendering vehicle ensure shape 99% same with following list:
>
> - Motor & sepeda:
> Honda Beat
> Honda Scoopy
> Honda Vario 125
> Honda Vario 160
> Honda PCX 160
> Honda Supra X 125
> Honda Revo
> Honda CBR150R
> Yamaha NMAX
> Yamaha Aerox
> Yamaha Mio M3
> Yamaha Fazzio
> Yamaha Gear 125
> Yamaha Jupiter Z1
> Yamaha R15
> Suzuki Satria F150
> Suzuki Nex II
> Kawasaki Ninja 250
> Kawasaki KLX 150
> Vespa Sprint
> Polygon Cascade
> United Miami
>
> - Mobil:
> Toyota Avanza
> Toyota Kijang Innova
> Toyota Innova Zenix
> Toyota Fortuner
> Toyota Rush
> Toyota Agya
> Toyota Calya
> Toyota Yaris
> Toyota Raize
> Toyota Hilux
> Honda Brio
> Honda HR-V
> Honda CR-V
> Honda Civic
> Honda Mobilio
> Suzuki Ertiga
> Suzuki XL7
> Suzuki Carry Pickup
> Suzuki APV
> Mitsubishi Xpander
> Mitsubishi Pajero Sport
> Mitsubishi L300
> Daihatsu Sigra
> Daihatsu Terios
> Daihatsu Gran Max
> Daihatsu Ayla
> Hyundai Stargazer
> Hyundai Creta
> Nissan Livina
> Wuling Air EV
> Suzuki Carry Pickup
> Daihatsu Gran Max Pickup
> Mitsubishi L300
> Toyota Hilux Single Cabin
> Toyota Hilux Double Cabin
> Isuzu Traga
> Isuzu Panther Pickup
> Wuling Formo Max
> Mitsubishi Colt T120SS
> Tata Super Ace
> - Kendaraan lebih dari roda 4:
> Hino Dutro 110 SD
> Hino Dutro 130 HD
> Hino Ranger FG 260
> Hino Ranger FL 235
> Hino Bus RK 280
> Isuzu Elf NMR 71
> Isuzu Elf NLR 55
> Isuzu Giga FVR
> Isuzu Giga FVM
> Mitsubishi Fuso Canter FE 71
> Mitsubishi Fuso Canter FE 74
> Mitsubishi Fuso Fighter FN 62
> Mitsubishi Fuso Fighter FN 61
> Mitsubishi Fuso FJ 2523
> Mercedes-Benz OH 1526
> Mercedes-Benz OH 1626
> Mercedes-Benz Axor 2528
> Scania K360
> Scania P360
> Volvo FM 440
> UD Trucks Quester
> Tata Ultra T.7

→ More than 80 vehicles in real proportions, with altered names.

**85.**

> after that: put into RULES.md, update README.md with best game screenshot image width 500px (height adjust) and push commit

→ Rule book, README and screenshot updated.

**86.**

> continue

**87.**

> for pemudi orange outfit follow a.png design

→ A field uniform with flame camouflage and invented emblems.

**88.**

> can you do faster?

→ From here on, shorter checks.

### Cover, menu and polish

**89.**

> Create game cover in 4 sec gif format for first load and after selected location only.

→ First animated cover.

**90.**

> for all mc outfit, ensure all attach to his body: e.g camo pattern, vest, text "dushub", etc

→ Outfit details shaped to the body.

**91.**

> for game cover, i want to replace the default sky and selected minimarket video with the gif. Generate with HD and proportional image

→ HD cover behind the menu.

**92.**

> for pol bb outfit shirt change to #827E60

→ Colour changed.

**93.**

> for npc who walk/running in pedestrian, no back forth keep run/walk forward

→ Walkers go on along the next pavement.

**94.**

> faster?

→ Shorter checks again.

**95.**

> don't get me wrong, gif image will be game cover permanently so user still can hit button menu

→ The cover became the permanent background, with the menu usable at once.

**96.**

> add menu button hover, auto close popup when click outside area

→ Hover effect; popups close on a click outside.

**97.**

> there is white spot in left side hover button. Fix it

→ White edge removed.

**98.**

> game cover is too goofy. make it more elegant with PS4 level cover game

→ New cover: dusk, rain, headlights, thin title.

**99.**

> in tentant popup, add more word "Dibuat oleh developer indonesia (link to [developer's site])"

→ Credit line added.

**100.**

> Add SEO and SEM for all related to parking simulator game and web based game and open world game

→ Page descriptions, sitemap, about pages and an ad kit.

**101.**

> when game start, mc show first time leaning to parking post

→ The shift opens with the attendant leaning on the booth.

**102.**

> change mc in cover game to realistic human character

→ Realistic attendant on the cover.

**103.**

> change mc to realistic dad bod

→ Broader build in the game.

**104.**

> for Realistic character on the cover, use a.png as reference

→ Cover redone from the reference picture.

**105.**

> hand skin in cover striped

→ Skin smoothed.

**106.**

> make default button color to default orange with 25% darker

→ Darker orange at rest.

**107.**

> in first page, make big button only "mulai main". The rest is grid 3 button below "mulai main" with 30% button transparent with icon.

→ One big button over three icon tiles.

**108.**

> move "pilih jalan" button beside selected location

→ Link placed beside the street name.

**109.**

> Change text to "Dibuat oleh Developer Indonesia"

→ Text changed.

**110.**

> add icon "mulai main"

→ Play icon.

**111.**

> make this page only support browser with keyboard

→ Phones and tablets get a notice.

**112.**

> in siap mulai jaga popup, change batal btn color to gray

→ Grey cancel button.

**113.**

> in jeda popup add icon button

→ Icons on the pause menu.

**114.**

> cannot access [local address]

→ The game was running at another local address.

**115.**

> show popup confirmation after user click "ke menu button" and "main ulang"

→ Both ask first.

**116.**

> after click "mulai jaga" button, add black screen progress around 3 second before gameplay

→ Three-second opening.

**117.**

> change wording "Rekor: Rp.xxx" to "Rekor Diri Sendiri: Rp.xxx"

→ Text changed.

### Publishing and outfits

**118.**

> run npx netlify deploy

**119.**

> push commit

**120.**

> merge url https://juru-parkir-game.netlify.app/game-simulator-parkir and https://juru-parkir-game.netlify.app/parking-simulator-game into https://juru-parkir-game.netlify.app/about-game and add toggle to switch language ID EN

→ One page with a language switch; the old addresses lead to it.

**121.**

> change to "Made by an Indonesian Developer"

→ Text changed.

**122.**

> when hovering pilih/ganti jalan, change from underline to a little scale up

→ Grows a little instead.

**123.**

> classify new category for mc outfit:
> 1. Versi Rompi
>     1. Rompi Oranye
>     2. Rompi Biru
>     3. Rompi Hijau Stabilo
> 2. Versi Resmi
>     1. Satpol BB
>     2. Dushub Biru Tua
>     3. Dinas Berhubungan
>     4. Dushub Formal
> 3. Versi Kostum Spesial
>     1. Pemudi Orange (Rename name to Pemudi Oranye)
>     2. FDR (see a.png for costume referense, use red moslem skullcap if using this custom)

→ Three outfit groups and a new costume.

**124.**

> Change Dushub Formal outfit to "Tantara" with camo #04360E and  #3B4D3C

→ Two-green camouflage.

**125.**

> change Dinas Berhubungan outfit follow a.png design. Change Dushub Biru tua to "Satpum" with b.png outfit look

→ Two redesigned uniforms.

**126.**

> add new custom "GRID JAYA" to special custom (see c.png for reference and display logo in front and back cloth, use as is red skullcap)

→ Another costume with an invented club logo.

**127.**

> change weapon of special custom from baton to flag red-orange diagonal

→ Hand flag.

**128.**

> change versi resmi cap to Topi Pet (PDH) style

→ Peaked service caps.

**129.**

> the flag is too big. Make is as small as lightstick

→ Flag made as small as the light stick.

**130.**

> for all npc person, make every element attach to their body, curve follow its body (eg. bag)

→ Bags, towels, scarves and visors follow the body.

**131.**

> prevent this game played in mobile desktop version

→ Phones are recognised in that mode too.

### New characters, last fixes, trailer

**132.**

> see npc-walking, npc-riding, npc-selling folder, i want to change all character precisely follow image inside:
> - npc-walking: all walking npc
> - npc-riding: all bike user
> - npc-selling: npc with cart (e.g bakso, pempek, etc)

→ Random clothes replaced by fifteen fixed characters.

**133.**

> see a.jpeg, use 3d model for main character (custom follow as-is selection). for versi resmi and kostum spesial, use pants not short

→ The attendant remodelled; shorts only under the vests.

**134.**

> when loading this web, ensure only if width screen is equal or more ti its height screen

→ A notice shows until the window is wide enough.

**135.**

> fix walking hawker still stuttering back-forth

→ Measured first: 92 left-right swings in 575 m. Steering was replaced by planned lines.

**136.**

> change "soal game ini" to "sekilas info game ini"

→ Text changed.

**137.**

> ensure voice muter when game is not played/not resumed

→ All game sound is tied to playing.

**138.**

> Generate 2 10 sec game trailer video for instagram story and linkedin size

→ Two trailers filmed inside the game, with original music.

**139.**

> Jeda, menu, black loading screen, shift result still hear voice from gameplay. Fix it no mistake

→ Last gaps closed, then tested with a real voice in every state.

**140.**

> now create agent.md and create very detail the prompt you gave your agent, or the transcript of the session that made it. Anyone can read it from the listing, so take out keys and anything private [the rest named a tool].

→ This file.

---

## 3. What went wrong, and what fixed it

| What was seen | The cause | What fixed it |
|---|---|---|
| Hawkers' carts jerked back and forth, even after an earlier fix | Several steering forces pulled at once, and collisions pushed the cart back out | The line is planned before the cart moves, round every obstacle. On it the cart can only go forward or stand still. A test guards this |
| Two carts met at a dead end and one kept turning round | Both tried to solve it at the same moment | The inner cart waits while the outer one leaves |
| Voices still heard on pause and in the menu, reported three times | The browser speaks outside the audio engine, so muting the engine was not enough. Later the player was also testing an older build | Speech is cut separately and checked by a timer. Every state was tested in a real browser with a real voice |
| People and cars vanished in plain view | The map was being rebuilt around the player | Everything appears and disappears only out of view |
| Walkers went back and forth on the pavement | They turned round at the end of every block | They look for the pavement that best continues their way |
| Feet sank into the pavement | The raised pavement was drawn, but not known to the walkers | Pavement height became part of the collision world |
| New map areas failed to load | A public map server refused or timed out | Several mirrors, a rest for a failing one, and patient retries |
| Clothing details floated beside the body | They were flat plates placed near it | They are shaped to the torso, sleeve or leg |
| The first cover looked goofy | It was drawn in the style of the game | A quiet film still with real light, depth and little movement |
| A reference picture was committed by mistake | It arrived after the check and before the commit | The staged files are looked at right before every commit |

---

## 4. How to prompt an agent for a game like this

What worked in this session:

- **One change per prompt.** Short prompts such as "change to waiting 10 second"
  were quick to do and easy to check.
- **Say what you see.** "their foot drown" and "cart wheel still show black only"
  pointed straight at the problem.
- **Give numbers.** 7 metres, 10 seconds, 25% darker, #827E60. Nothing to guess.
- **Give pictures for looks.** Clothes and characters came out much closer from a
  reference picture than from a description.
- **Correct at once.** "no i mean..." after a misunderstanding saved a lot of work.
- **Write the rules down.** `RULE.md` kept decisions alive through a long session.
- **Report the same bug again if it is still there**, and say where you saw it.
  Also check that you are testing the newest version.

What would have saved time:

- Saying early that the game is for keyboards and wide screens only.
- Settling the art style of the cover before the first version.
- Asking for a test with every fix of movement or sound.

---

## 5. What was left out

- Names of tools and services used to write the code, and one remark in a prompt
  that named one.
- Personal details, private links, file paths on the maker's computer, and
  account matters.
- The reference pictures. They are described only where the prompt mentions them.
- The agent's own long answers. The result lines are short summaries of them,
  checked against the commit history.
- Keys and passwords: the game uses none.
- Full street addresses in one prompt, shortened to the street.

Vehicle and brand names inside the quoted prompts belong to their owners. The
game uses altered names and none of their logos, and it is not connected with
them.
