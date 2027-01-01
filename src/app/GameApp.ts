// Application lifecycle: loading a location, menus, the session, scoring and
// the main loop. Simulation, geography and rendering live in their own modules.

import { keepAwake, onBack, toast, whenIdle } from './AppShell';
import { TOUCH } from './device';
import { language, loadingText, t as tr } from '../i18n';
import { checkWindow } from './viewport';
import { dayPart } from '../ui/HUD';
import * as THREE from 'three';
import { AudioManager } from '../audio/AudioManager';
import { LOCATIONS } from '../geo/GeoConfig';
import { LANDMARKS, measured, placeLandmark, toMap, type LandmarkId } from '../geo/Landmarks';
import { BOUTIQUES } from '../geo/Boutiques';
import type { Boutique, GeoLocation } from '../geo/types';
import { closestOnSegment, pointInPolygon, yOf, type P2 } from '../geo/geometry2d';
import { placeMini } from '../geo/Kampung';
import { Way } from '../game/Way';
import { cleanRide } from '../game/CabRide';
import { FUEL_STATIONS } from '../geo/FuelStations';
import { MINI_FUEL } from '../geo/MiniFuel';
import { fetchWeather, type Weather } from '../geo/WeatherClient';
import { loadWorldData, NoSiteError } from '../geo/WorldSource';
import { CameraController } from '../game/CameraController';
import { canSeal, openSave } from '../game/SaveFile';
import { cleanClothes, type CharacterData, packClothes, unpackClothes, wearing, worn } from '../game/Character';
import { EconomyManager } from '../game/EconomyManager';
import type { Crash } from '../game/BikeRide';
import { isWreck, lasts } from '../game/Damage';
import { CONFIG, cabFare, fuelPrice, lineFare, tankRange } from '../game/GameConfig';
import { lineOf } from '../game/AngkotRoutes';
import { isLine } from '../game/Fleet';
import { basketCount, basketPacks, basketTotal, SHOP_GOODS } from '../game/ShopGoods';
import { InputManager } from '../game/InputManager';
import type { InteractionTarget } from '../game/InteractionManager';
import { type MoveInput, PlayerController } from '../game/PlayerController';
import { knockOver } from '../game/Scare';
import { pruneMaps } from '../geo/MapStore';
import { CITIES, isCity, type CityId } from '../geo/Cities';
import { isCasual, lotKey, readExport, SaveManager, shiftCategory, type LastPage, type LiveShift } from '../game/SaveManager';
import { SceneManager } from '../game/SceneManager';
import { TimeManager } from '../game/TimeManager';
import { GREETING, todaysHoliday } from '../game/Holiday';
import { FED_UP, FREE_LEAVING, FREE_PARKED } from '../game/Remarks';
import { ASK, CAB, LINE, PAY } from '../game/SmallTalk';
import { FESTIVE } from '../world/Festive';
import { decorate } from '../world/Props';
import { WeatherWatch } from '../game/WeatherWatch';
import type { AppState, Settings, SummaryData } from '../game/types';
import { clamp, formatRupiah } from '../game/utils';
import type { TrafficVehicle } from '../game/TrafficManager';
import type { Vehicle, VehicleEvent } from '../game/Vehicle';
import type { AreaCar, Post } from '../game/AreaParking';
import { TouchControls } from '../ui/TouchControls';
import { HUD } from '../ui/HUD';
import { Dazzle } from '../game/Dazzle';
import { Flashlight } from '../game/Flashlight';
import { Cigarette, Smokes } from '../game/Smoking';
import { Stamina } from '../game/Stamina';
import { BigMap } from '../ui/BigMap';
import type { Blip, MapState } from '../ui/MapArt';
import { MiniMap } from '../ui/MiniMap';
import { UIManager } from '../ui/UIManager';
import { PerfOverlay } from '../ui/PerfOverlay';
import { ABOUT, GRAPHICS } from '../game/Graphics';
import { createMaterials, lightCity, type Materials } from '../world/Materials';
import { VehicleFactory } from '../world/VehicleFactory';
import { LEVEL } from '../sim/Decks';
import { kindAt, storeyAt } from '../sim/Storeys';
import { inChair, leaveBooth, type ShopScene } from '../game/ShopScene';
import type { ChairSit } from '../sim/BarberChair';
import { wayThrough } from '../sim/IndoorPath';
import { type DoorState, openDoor, type ShopDoor } from '../sim/Door';
import { eatable } from '../world/Foods';
import { SEE, WorldSession, type Bubble, type Offer } from './WorldSession';
import { loadCast } from '../world/Cast';
import { loadOutfit } from '../world/Gear';
import type { Seat, Spot } from '../sim/CollisionWorld';
import type { Mart } from '../sim/Mart';
import type { Person } from '../game/PedestrianManager';
import { Mover } from '../sim/Mover';
import { circleVsObb } from '../sim/obb';

/** The black progress screen between Mulai Jaga and the shift. */
const OPENING_MS = 3000;

const flat = (p: { x: number; z: number }) => ({ x: p.x, z: p.z });
const SCENE_AT = new THREE.Vector3();

export class GameApp {
  private state: AppState = 'loading';
  /** Jeda opened from the main menu (first page), not from an actual playing session. */
  private menuJedaOpen = false;
  private scene!: SceneManager;
  private mats!: Materials;
  private factory!: VehicleFactory;
  private session: WorldSession | null = null;
  private player!: PlayerController;
  private cam!: CameraController;
  private input!: InputManager;
  private audio = new AudioManager();
  private time = new TimeManager();
  private economy = new EconomyManager();
  private hud = new HUD();
  private touch: TouchControls | null = null;
  private flashlight!: Flashlight;
  private dazzled = new Dazzle();
  private bigMap: BigMap = new BigMap((p) => this.aim(this.reachable(p, this.bigMap)));
  private miniMap = new MiniMap(document.getElementById('minimap') as HTMLCanvasElement);
  private ui: UIManager;

  private reputation = CONFIG.player.startReputation;
  private risk = 0;
  private incidents = 0;
  private raided = false;
  private elapsed = 0;
  private target: InteractionTarget | null = null;
  /** A car stopped at a street food stall whose parking money can be collected. */
  /** A vehicle in the street by another P, waiting to be waved in. */
  private askTarget: AreaCar | null = null;
  private atPost: Post | null = null;
  private stallTarget: { v: Mover; fee: number; where: string; pay: () => void } | null = null;
  /** Food on sale within reach, when nothing about parking needs doing. */
  private food: Offer | null = null;
  private boughtAt = -10;
  private guiding: Vehicle | null = null;
  private callTimer = 0;
  private hornCooldown = 0;
  /** How long each driver had been stuck when they last sounded the horn. */
  private hooted = new WeakMap<Mover, number>();
  /** When the attendant's own horn last sounded. */
  private honkedAt = -1e9;
  private announced = new WeakSet<Vehicle>();
  private menuTime = 0;
  /** Seconds the current map has been drawn. */
  private warm = 0;
  private loadId = 0;
  /** The location last asked for, to try again after a failure. */
  private wanted: GeoLocation | null = null;
  /** What was to be shown there, instead of the menu (`reopen`). */
  private wantedPage: (() => void) | null = null;
  private liveTimer = 0;
  /** The attendant is at the lot; away from it the lot is free parking. */
  private onDuty = true;
  /** What drivers say out loud at a lot with nobody minding it. */
  private remarks: Array<{ vehicle: Mover; x: number; z: number; vendor: Bubble }> = [];
  private clock = new THREE.Clock();
  /** The real weather where the attendant stands. */
  private weather = new WeatherWatch(
    () => fetchWeather(this.session!.data.frame.geo(this.player.position)),
    (w) => this.setWeather(w),
  );

  constructor(private canvas: HTMLCanvasElement) {
    this.ui = new UIManager({
      onBegin: () => void this.begin(),
      onContinue: () => void this.continueGame(),
      onForget: () => {
        SaveManager.clearLive();
      },
      onUpload: (f) => void this.upload(f),
      onStart: () => this.again(),
      onResume: () => this.resume(),
      onRestart: () => this.again(),
      onRefresh: () => void this.refresh(),
      onMap: () => this.session && this.bigMap.show(this.mapState(true)),
      onMenu: () => this.toMenu(),
      onRetry: () => void this.load(this.wanted ?? SaveManager.loadLocation(), this.wantedPage),
      onSettingsChange: (s) => this.applySettings(s),
      onLocation: (l) => void this.load(l, null, true),
      onCharacter: (c) => this.applyCharacter(c),
      onClick: () => {
        this.audio.unlock();
        this.audio.click();
      },
    });

    try {
      this.scene = new SceneManager(canvas);
      this.ui.hardwareKnown();
    } catch {
      this.ui.showError(tr('Browser ini belum bisa menjalankan WebGL. Coba Chrome atau Firefox versi terbaru.'));
      return;
    }
    this.mats = createMaterials();
    this.factory = new VehicleFactory(this.mats);
    const character = SaveManager.loadCharacter();
    this.player = new PlayerController(this.scene.scene, this.mats.skinned, worn(character), character.name);
    this.flashlight = new Flashlight(this.scene.scene);
    this.hud.setName(character.name);
    this.cam = new CameraController(this.scene.camera);
    this.input = new InputManager(canvas);
    if (TOUCH) {
      this.touch = new TouchControls(canvas, this.input);
      onBack(() => this.back());
      whenIdle(() => this.state === 'main-menu' && !document.querySelector('.modal:not(.hidden)'));
    }
    void todaysHoliday().then((h) => this.ui.setCover(h));
    this.wire();
    this.applySettings(this.ui.getSettings());

    // QA hook (harmless in production): inspect live state from the console.
    (window as unknown as { __app?: unknown }).__app = this;
    if (PerfOverlay.on) this.perf = new PerfOverlay(GRAPHICS.hardware?.gpu ?? '?');
    requestAnimationFrame(this.loop);
    window.addEventListener('pagehide', () => this.saveLive());
    // What older versions of the game saved goes: places, shifts, results and all map. Settings and the attendant stay.
    const old = SaveManager.pruneOld();
    void pruneMaps().then((n) => {
      if (n + old) console.info(`[cache] ${n + old} entri lama dibersihkan`);
    });
    // Opened anew, the game always starts on the main menu; a refresh shows again what was there before it.
    this.reopen(SaveManager.loadPage());
  }

  /** After a refresh: back to the shift, the result or the game over that was shown. Null: the main menu. */
  private reopen(page: LastPage | null): void {
    const live = page?.at === 'shift' ? SaveManager.loadLive() : null;
    const id = page?.at === 'shift' ? live?.location : page?.location;
    const loc = LOCATIONS.find((l) => l.id === id);
    if (!page || !loc) {
      // No map is fetched or built until a location is clicked.
      this.toMenu();
      this.checkViewport();
      return;
    }
    void this.load(loc, () => {
      if (page.at === 'shift') {
        this.resumeShift(live!);
        if (page.paused === null && !document.hidden) return;
        this.play(1 / 60); // everybody in their place behind the popup
        this.pause();
        return;
      }
      this.input.setEnabled(false);
      if (page.at === 'over') {
        this.overWhy = page.why;
        this.gameOver();
      } else {
        this.state = 'session-complete';
        this.ui.showSummary(page.summary);
      }
    });
  }

  private wire(): void {
    this.input.onInteract = () => this.interact();
    this.input.onAction = () => this.act();
    this.input.onCycle = () => this.session?.interaction.cycle();
    this.input.onSmoke = () => this.smoke();
    this.input.onEat = () => this.eat();
    this.input.onLight = () => {
      if (this.state !== 'playing' || this.player.inCab) return;
      this.flashlight.on = !this.flashlight.on;
      this.audio.torch(this.flashlight.on);
    };
    this.input.onJump = () => {
      if (this.state === 'playing' && !this.scened && !this.player.riding && this.player.jump(this.session?.world.collision)) this.audio.jump();
    };
    this.input.onHorn = () => this.honk();
    if (!TOUCH) this.input.onCheat = () => this.openCheat(); // not on a phone or tablet, even with a keyboard
    this.player.onLand = (k) => this.audio.land(k);
    this.input.onPause = () => {
      if (this.ui.closeOpenModal()) return; // Escape leaves the popup first, not the pause
      if (this.menuJedaOpen) this.resume(); // toggle Jeda closed again from the main menu
      else if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
      else if (this.state === 'main-menu') this.pauseFromMenu();
    };
    this.input.onRecenter = () => !this.scened && this.cam.recenter(this.player.heading);
    this.input.onBlur = () => this.pause();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      this.saveLive(); // a phone may close the game from here on without another word
      this.pause();
    });
    window.addEventListener('pagehide', () => this.audio.setActive(false));
    window.addEventListener('resize', () => this.checkViewport());
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.saveLive();
      this.state = 'error';
      this.input.setEnabled(false);
      this.audio.setActive(false);
      // Phones take the graphics from a game left in the background: open it again where it was.
      // Not when it happens right after opening, or that would go on forever.
      if (TOUCH && performance.now() > 30_000) location.reload();
      else this.ui.showError(tr('Grafisnya putus. Muat ulang halaman ya.'));
    });
  }

  /** The phone's back button; false when there is nothing left to go back from. */
  private back(): boolean {
    if (this.ui.closeOpenModal()) return true;
    if (this.menuJedaOpen || this.state === 'paused') this.resume();
    else if (this.state === 'playing') this.pause();
    else if (this.state === 'session-complete' || this.state === 'game-over') this.toMenu();
    else return this.state === 'loading';
    return true;
  }

  private applySettings(s: Settings): void {
    this.cam.applySettings(s);
    this.audio.setVolume(s.volume);
    this.scene.setQuality(s.quality);
  }

  /** A saved game from a file (Ekspor data): it waits behind Lanjut Main, like one saved here, and takes the place of that one once confirmed. */
  private async upload(f: File): Promise<void> {
    if (!canSeal()) return toast(tr('Ekspor dan unggah data cuma bisa lewat alamat https.'));
    const text = f.size < 5e6 ? await f.arrayBuffer().then((b) => openSave(new Uint8Array(b))).catch(() => null) : null;
    if (this.state !== 'main-menu') return;
    if (!text || !readExport(text)) return toast(tr('File ini bukan data game yang bisa dipakai.'));
    if (!SaveManager.loadCasual()) return this.takeOver(text);
    this.ui.confirm('Ganti data tersimpan?', 'Ganti', () => this.takeOver(text), 'Game yang tersimpan sekarang bakal diganti isi file ini.');
  }

  private takeOver(text: string): void {
    if (!SaveManager.importPlayer(text)) return toast(tr('Datanya nggak bisa disimpan di perangkat ini.'));
    const c = SaveManager.loadCharacter();
    this.applyCharacter(c);
    this.ui.setCharacter(c);
    this.ui.showSave();
    this.ui.setBest(SaveManager.loadSummary());
    toast(tr('Data masuk. Tekan Lanjut Main buat nerusin.'));
  }

  private applyCharacter(c: CharacterData): void {
    const outfit = worn(c);
    this.player.setLook(outfit.look, outfit.tag, c.name);
    this.hud.setName(c.name);
  }

  private setWeather(w: Weather | null): void {
    this.scene.setWeather(w);
    this.audio.setRain(w?.rain ?? 0);
    this.hud.setWeather(w);
  }

  private checkViewport(): void {
    if (!checkWindow()) this.pause();
  }

  // --- Locations --------------------------------------------------------

  private async load(loc: GeoLocation, page: (() => void) | null = null, menu = false): Promise<void> {
    const id = ++this.loadId;
    this.wanted = loc;
    this.wantedPage = page;
    this.state = 'loading';
    this.hud.setVisible(false);
    // From the menu, the menu stays: cover, buttons and all, with a progress bar where the place was named.
    this.ui.showScreen(menu ? 'menu' : 'loading');
    let shown = 0; // one percentage for the whole load; it never runs back
    const progress = (part: number) => {
      if (id !== this.loadId) return;
      shown = Math.max(shown, part);
      if (menu) this.ui.setBusy(shown);
      else this.ui.setLoading(loadingText(shown));
    };
    progress(0);
    let next: WorldSession | null = null;
    let used = loc;
    let notice = '';
    const build = (l: GeoLocation) => this.build(l, progress);
    try {
      next = await build(loc);
    } catch (err) {
      console.warn('[lokasi]', loc.label, err);
      notice = err instanceof NoSiteError ? err.message : 'Peta OpenStreetMap lagi gagal dimuat.';
      // Fall back to what is already on screen, or to a bundled place.
      if (!this.session) {
        for (const l of LOCATIONS.filter((x) => x.id !== loc.id)) {
          try {
            next = await build(l);
            used = l;
            break;
          } catch (e) {
            console.warn('[lokasi]', l.label, e);
          }
        }
        if (!next) {
          this.ui.setBusy(null);
          this.state = 'error';
          this.ui.showError(tr('Gagal muat lokasi. Cek koneksi internet, terus coba lagi.'));
          return;
        }
      }
    }
    if (id !== this.loadId) {
      next?.dispose();
      return;
    }
    if (next) {
      this.moveInto(next);
      SaveManager.saveLocation(used);
      this.placePlayer();
    }
    if (!menu) {
      await this.ui.scratched();
      if (id !== this.loadId || (this.state as string) !== 'loading') return;
    }
    this.ui.setBusy(null);
    this.ui.setLocation(this.session!.data.location, notice);
    if (page && used.id === loc.id && next) {
      page();
    } else {
      this.toMenu();
      this.ui.ready();
    }
    this.checkViewport();
  }

  /** The streets of a place, ready to be shown, with all that lives in them. */
  private async build(l: GeoLocation, progress: (part: number) => void): Promise<WorldSession> {
    const cast = Promise.all([loadCast(), loadOutfit(this.player.human.look)]);
    // Downloading the map is the first 60%, building the streets the rest, or all of it with a saved map.
    let before = 0;
    const got = (part: number) => progress(part * (before = 0.6));
    const [data, holiday] = await Promise.all([loadWorldData(l, CONFIG.lot.sizes, got), todaysHoliday()]);
    decorate(holiday === 'tahunbaru' ? null : holiday); // New Year is for the cover only
    // The people are fetched alongside the map; a slow connection does not hold up the game for long.
    await Promise.race([cast, new Promise((done) => setTimeout(done, 10_000))]);
    const s = new WorldSession(data, this.scene.scene, this.mats, this.factory);
    await s.prepare((f) => progress(before + f * (1 - before)));
    this.scene.warm(this.mats);
    return s;
  }

  /** From one world into the next; the old one is thrown away. */
  private moveInto(next: WorldSession): void {
    this.session?.dispose();
    this.session = next;
    this.weather.forget();
    this.setWeather(null);
    this.warm = 0;
    next.vehicles.onEvent = (type, v) => this.onVehicleEvent(type, v);
    next.dynamic.canVanish = (x, z, y) => this.outOfView(x, z, y);
    next.highways.unseen = (x, z, y) => this.outOfView(x, z, y, GRAPHICS.view + 15);
    next.cones.onKnock = (x, z, force) => this.state === 'playing' && this.audio.cone(x, z, force * 0.7);
    next.people.onShout = (p) => {
      if (this.state !== 'playing') return;
      const v = p.vendor!;
      this.audio.vendorSound(p.x, p.z, v.type.sound);
      next.onSpeak!(p, next.voiceOf(p), v);
      v.shoutIn = Math.max(v.shoutIn, v.shoutLeft + 1.5); // never over their own words
    };
    next.onSpeak = (at, voice, bubble) => {
      if (this.state !== 'playing') return;
      // The bubble stays until the words are out.
      bubble.shoutLeft = Math.max(bubble.shoutLeft, this.audio.speak(at, voice, bubble.shout, language()) + 0.3);
    };
  }

  /** Refresh in Jeda is at work. */
  private refreshing = false;

  /**
   * Refresh in Jeda: what reloading the page does, but behind the popup. The game is saved, the map, the streets and
   * everybody in them are made anew, and the shift goes on from the saved game, still paused. Until that is done, or when
   * it fails, the old street stays. Going to the menu calls it off.
   */
  private async refresh(): Promise<void> {
    const old = this.session, saved = this.liveNow();
    if (this.state !== 'paused' || this.refreshing || !old || !saved) return;
    this.saveLive();
    const live = JSON.parse(JSON.stringify(saved)) as LiveShift; // as it would come back from the saved game
    const id = ++this.loadId;
    this.refreshing = true;
    let shown = 0;
    const progress = (part: number) => {
      if (id === this.loadId) this.ui.setRefreshing((shown = Math.max(shown, part)));
    };
    progress(0);
    let next: WorldSession | null = null;
    try {
      next = await this.build(old.data.location, progress);
    } catch (err) {
      console.warn('[refresh]', err);
    }
    if (id !== this.loadId || (this.state as string) !== 'paused') {
      next?.dispose();
      if (id === this.loadId) this.endRefresh(); // the graphics gave out meanwhile
      return;
    }
    this.endRefresh();
    if (!next) return toast(tr('Gagal refresh. Cek koneksi internet, terus coba lagi.'));
    this.moveInto(next);
    this.resumeShift(live);
    this.play(1 / 60); // everybody in their place behind the popup
    this.pause();
    toast(tr('Selesai refresh. Lanjut dari posisi terakhir.'));
  }

  private endRefresh(): void {
    this.refreshing = false;
    this.ui.setRefreshing(null);
  }

  /** Vehicles the attendant walked into, and where the attendant stood. */
  private held = new Map<Mover, { x: number; z: number }>();

  /**
   * Walking into a moving vehicle stops it: the driver waits, and
   * only drives on once the attendant has stepped off from where they bumped it.
   */
  private holdBumped(): void {
    const s = this.session!;
    const p = this.player.position;
    for (const m of s.dynamic.near(this.player.position)) {
      if (m.parkedLike || m === s.cabs.cab || (m.leaving && Math.abs(m.v) < 0.3) || this.held.has(m)) continue;
      if (Math.abs(m.axle.x - p.x) > 8 || Math.abs(m.axle.z - p.z) > 8) continue;
      if (!circleVsObb(p.x, p.z, CONFIG.player.radius + 0.12, m.body())) continue;
      m.held = true;
      this.held.set(m, { x: p.x, z: p.z });
    }
    for (const [m, h] of this.held) {
      const gone = m === s.cabs.cab || !s.dynamic.movers.includes(m) && !s.dynamic.high.includes(m);
      if (gone || Math.hypot(p.x - h.x, p.z - h.z) > 0.7) {
        m.held = false;
        this.held.delete(m);
      }
    }
  }

  private viewPoint = new THREE.Vector3();
  /** What P would do here, apart from parking work: sit, kick a bin or cone, or lean on something. */
  private chore: { kind: 'door'; door: ShopDoor; state: DoorState; label: string } | { kind: 'ride'; ride: () => void; label: string } | { kind: 'hail'; v: TrafficVehicle; s: number; label: string } | { kind: 'sit'; seat: Seat; label: string } | { kind: 'cone'; label: string } | { kind: 'dress'; shop: Boutique; label: string } | { kind: 'kick' | 'lean'; spot: Spot; label: string } | null = null;

  /** Out of the camera's sight (behind it, off screen or beyond drawing range). */
  private outOfView(x: number, z: number, height = 0, far = SEE + 10): boolean {
    const cam = this.scene.camera;
    if (Math.hypot(x - cam.position.x, z - cam.position.z) > far) return true;
    // A margin, so something half on screen or about to swing in counts as seen.
    for (const y of [0.3, 1.6]) {
      const v = this.viewPoint.set(x, y + height, z).project(cam);
      if (v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.25) return false;
    }
    return true;
  }

  /** The spot in the address, if any: ?landmark=<id> or ?at=<latitude>,<longitude>. */
  private get askedSpot(): string {
    const q = new URLSearchParams(location.search);
    return q.get('landmark') ?? q.get('at') ?? '';
  }

  private placePlayer(): void {
    this.putAtStart();
    // The spot in the address may be in another city.
    const p = this.player.position;
    this.settleIn(this.session!.border.at(p));
    this.started = { x: p.x, z: p.z };
    this.fence();
  }

  /** Where the shift starts, also for one taken up again. */
  private started: P2 = { x: 0, z: 0 };
  /** The edge of a shift with a timer, for the maps. */
  private edge: P2[] | null = null;
  /** With a timer the attendant stays near the start; casual play goes anywhere. */
  private fence(): void {
    const { x, z } = this.started, r = CONFIG.roam;
    this.session!.border.limit(this.time.timed ? this.started : null, r);
    this.edge = this.time.timed ? Array.from({ length: 73 }, (_, k) => ({ x: x + Math.sin((k * Math.PI) / 36) * r, z: z + Math.cos((k * Math.PI) / 36) * r })) : null;
  }
  /** A spot picked on `map`, or null (and a word why) when it is outside that circle. */
  private reachable(p: P2 | null, map: BigMap): P2 | null {
    if (!p || this.session!.border.room(p) > 0) return p;
    map.setPin(null);
    toast(tr('Di luar batas jaga {n} m. Pilih yang lebih dekat.', { n: CONFIG.roam }));
    return null;
  }

  /** The attendant is in this city, without having crossed a border. */
  private settleIn(city: CityId | null): void {
    const { border } = this.session!;
    border.current = city;
    if (city) void this.session!.openCity(city).catch((err) => console.warn('[kota]', city, err));
  }

  /** The city whose map is on its way, and how much of it is there. */
  private entering: { city: CityId; part: number } | null = null;
  /** After a failed download, when to try again. */
  private enterAgainAt = 0;

  /** At a border: yes, go in. Its map is loaded (and kept), then the way is free. */
  private async enterCity(): Promise<void> {
    const s = this.session, city = s?.border.near;
    if (!s || !city || this.entering || this.overIn > 0 || this.elapsed < this.enterAgainAt) return;
    const entering = (this.entering = { city, part: 0 });
    const x = CITIES[city].name;
    try {
      await s.openCity(city, (part) => (entering.part = part));
      if (this.session !== s) return;
      s.border.enter(city);
    } catch (err) {
      console.warn('[kota]', city, err);
      if (this.session === s) this.hud.notify(tr('Peta {x} gagal diunduh. Cek internet, nanti dicoba lagi.', { x }), 'bad');
      this.enterAgainAt = this.elapsed + 12;
    } finally {
      this.entering = null;
    }
  }

  /** Where the attendant is among the cities, each frame. */
  private updateBorder(): void {
    const s = this.session!, m = s.ride.bike ?? s.cabs.cab;
    const v = m ? m.v : this.player.speed, h = m ? m.axle.h : this.player.heading;
    const p = this.player.position;
    if (s.border.update({ x: p.x, z: p.z }, { x: Math.sin(h) * v, z: Math.cos(h) * v })) {
      this.hud.notify(tr('Sekarang kamu di {x}', { x: CITIES[s.border.current!].name }), 'info');
    }
    if (s.border.near) void this.enterCity();
    const e = this.entering; // a saved map is there at once, without a word
    const edge = !s.cabs.cab && s.border.room(p) < (m ? 9 : 3);
    this.hud.showBorder(e && e.part > 0 ? loadingText(e.part) : edge ? tr('Batas jaga {n} m. Main santai bisa keliling bebas.', { n: CONFIG.roam }) : null);
  }

  private putAtStart(): void {
    const s = this.session!.start;
    // To look at one of the real places: ?landmark=monas (ids in geo/Landmarks.ts).
    const id = new URLSearchParams(location.search).get('landmark');
    if (id && id in LANDMARKS) {
      const p = placeLandmark(id as LandmarkId, this.session!.data.frame);
      const at = toMap(p, [0, measured(p.id).half[1] + 30]);
      this.player.place(at.x, at.z, p.yaw + Math.PI);
      this.cam.snapTo(this.player.position, p.yaw);
      return;
    }
    // Or any spot in the city: ?at=<latitude>,<longitude>,<way to look, in degrees>.
    const spot = new URLSearchParams(location.search).get('at')?.split(',').map(Number);
    if (spot && spot.length >= 2 && spot.every(Number.isFinite)) {
      const wf = this.session!.data.frame, at = wf.toLot(wf.proj.toLocal(spot[0], spot[1])), yaw = ((spot[2] ?? 0) * Math.PI) / 180;
      this.player.place(at.x, at.z, yaw);
      this.cam.snapTo(this.player.position, yaw + Math.PI);
      return;
    }
    this.player.startLeaning(s.lean);
    this.cam.snapTo(this.player.position, s.azimuth);
  }

  // --- Session flow -----------------------------------------------------

  /** Lanjut Main: the saved casual game, at its own place (loaded first if another is on screen). */
  private async continueGame(): Promise<void> {
    const saved = SaveManager.loadCasual();
    if (!saved || this.state !== 'main-menu') return;
    if (this.session?.data.location.id !== saved.location) {
      await this.load(LOCATIONS.find((l) => l.id === saved.location)!, null, true);
      if (this.session?.data.location.id !== saved.location) return; // could not be loaded: the menu says so
    }
    await this.begin(saved);
  }

  /** From the menu: about 3 s of black with a progress bar, then the shift (or the saved game given). */
  private async begin(saved: LiveShift | null = null): Promise<void> {
    if (!this.session || this.state !== 'main-menu') return;
    this.state = 'loading'; // nothing moves or counts down yet
    this.ui.showScreen(null);
    void this.weather.check(); // known by the time the street shows
    await this.ui.opening(OPENING_MS);
    if ((this.state as string) !== 'loading') return; // the graphics gave out meanwhile
    // Mulai Main always starts anew (replacing a saved game); Lanjut Main goes on with it.
    if (saved && saved.location === this.session.data.location.id) this.resumeShift(saved);
    else this.newGame();
    this.checkViewport();
    if (document.hidden) this.pause();
  }

  /** Main Ulang and Main Lagi: straight in, without the black screen. */
  private again(): void {
    this.newGame();
    if (this.session) void this.weather.check();
  }

  /** A new shift, not one taken up again. A new casual game wipes the whole saved player first. */
  private newGame(): void {
    const c = SaveManager.loadCharacter();
    if (c.minutes === 0 && this.session) {
      SaveManager.resetPlayer(c, this.session.data.location);
      this.applyCharacter(SaveManager.loadCharacter()); // with the hair they came with
    }
    this.startSession();
  }

  private startSession(): void {
    if (!this.session) return;
    this.reputation = clamp(SaveManager.loadSummary().reputation, 20, 100);
    this.risk = this.incidents = this.elapsed = this.enterAgainAt = 0;
    this.aim(null);
    this.raided = false;
    this.guiding = null;
    this.target = this.scened = this.standAt = this.inSeat = null;
    this.time.setMinutes(SaveManager.loadCharacter().minutes);
    this.time.reset();
    this.targetStage = 0;
    this.economy.reset();
    this.session.reset();
    this.remarks = [];
    this.held.clear();
    this.flashlight.on = false;
    this.overIn = 0;
    this.blood = CONFIG.knock.lives;
    this.stamina.reset();
    this.smokes.reset();
    this.snacks = [];
    this.player.eater.drop();
    this.clothes = cleanClothes(null, SaveManager.loadCharacter());
    this.placePlayer();
    this.updateDuty(true);
    this.input.clear();
    this.hud.clearNotifications();
    this.hud.setObjective(CONFIG.session.objective);
    if (FESTIVE.now) this.hud.notify(tr(GREETING[FESTIVE.now]), 'good');
    this.hud.setVisible(true);
    this.ui.showScreen(null);
    this.input.setEnabled(true);
    this.audio.unlock();
    this.audio.setActive(true);
    this.audio.prepareSpeech(language());
    this.state = 'playing';
    this.savePage(null);
    this.syncHud();
  }

  /** A shift is being played, or paused since then: a refresh comes back to it. Not once it is lost: then to the game over. */
  private savePage(paused: number | null): void {
    if (this.overIn <= 0) SaveManager.savePage({ at: 'shift', paused });
  }

  /** Targets reached this shift; the next one only counts once this many are done. */
  private targetStage = 0;

  /** The target ladder for the chosen shift length (empty without a timer). */
  private get targets(): number[] {
    return this.time.timed ? CONFIG.targets[this.time.duration / 60] ?? [] : [];
  }

  /** The target being worked towards now (the last one once all are reached). No timer, no target (0). */
  private get shiftTarget(): number {
    const t = this.targets;
    return t.length ? t[Math.min(this.targetStage, t.length - 1)] : 0;
  }

  /** Move to the next target once the current one is reached, one at a time. */
  private checkTargets(): void {
    const t = this.targets;
    if (this.targetStage >= t.length || this.economy.revenue < t[this.targetStage]) return;
    this.targetStage++;
    this.audio.fanfare(true);
    this.hud.notify(this.targetStage < t.length
      ? tr('Target {n} tercapai! Target berikutnya {x}.', { n: this.targetStage, x: formatRupiah(t[this.targetStage]) })
      : tr('Semua {n} target tercapai!', { n: t.length }), 'good');
  }

  /** Back into the shift that was on before the page was reloaded. */
  private resumeShift(live: LiveShift): void {
    this.startSession();
    if (isCasual(live)) {
      this.time.setMinutes(0); // a casual game stays one, whatever shift length was picked since
      this.time.reset();
      this.fence();
    }
    this.time.restore(live.timeRemaining, live.elapsed);
    this.elapsed = live.elapsed;
    this.economy.revenue = live.revenue;
    // Targets already passed before the refresh stay passed.
    while (this.targetStage < this.targets.length && live.revenue >= this.targets[this.targetStage]) this.targetStage++;
    this.economy.transactions = live.transactions ?? [];
    this.reputation = clamp(live.reputation, 0, 100);
    this.risk = live.risk;
    this.incidents = live.incidents;
    this.flashlight.on = !!live.flashlight;
    if (Number.isFinite(live.blood)) this.blood = clamp(Math.floor(live.blood!), 1, CONFIG.knock.lives);
    this.stamina.reset(live.stamina, live.spent);
    this.smokes.reset(live.smokes?.sticks, live.smokes?.puffs);
    this.snacks = (live.snacks ?? []).filter(eatable);
    this.clothes = unpackClothes(live, SaveManager.loadCharacter());
    // Another spot asked for in the address since then: stay there, where startSession put the attendant.
    // After an update that moved the lot, saved positions mean nothing: start at the lot.
    const here = this.session!.data.location, moved = live.lot ? live.lot !== lotKey(here) : !!here.beside;
    const asked = !!this.askedSpot && this.askedSpot !== live.spot;
    if (moved && !asked && Number.isFinite(live.lat) && Number.isFinite(live.lon)) {
      // The lot is somewhere else now: the attendant is still put where they stood on the globe.
      const wf = this.session!.data.frame, at = wf.toLot(wf.proj.toLocal(live.lat!, live.lon!));
      this.settleIn(isCity(live.city) ? live.city : this.session!.border.at(at));
      this.player.place(at.x, at.z, live.heading);
      this.cam.snapTo(this.player.position, live.heading + Math.PI);
    } else if (!moved && !asked) {
      if (live.pin && Number.isFinite(live.pin.x) && Number.isFinite(live.pin.z) && this.session!.border.room(live.pin) > 0) this.aim(live.pin);
      this.settleIn(isCity(live.city) ? live.city : this.session!.border.at(live));
      this.player.place(live.x, live.z, live.heading);
      // Up on a deck again once that is built; until then the ground holds.
      const y = live.y ?? live.loans?.find((l) => l.ridden)?.y;
      this.aloft = Number.isFinite(y) && y! > 0.5 ? { x: live.x, z: live.z, y: y! } : null;
      this.session!.bringBack(live.loans);
      // In a taxi or an angkot: still in it, and on it goes.
      const ride = this.session!.ride.bike ? null : cleanRide(live.ride);
      if (ride) {
        this.aloft = null;
        const cab = this.session!.rideOn(ride);
        if (ride.line) this.hearStops(cab);
        else this.hearPump();
        this.toPump(ride.pump ?? null);
      }
      this.sitOnBike();
      this.cam.snapTo(this.player.position, live.heading + Math.PI);
    }
    void this.weather.check();
    this.updateDuty(true);
    this.syncHud();
    // Sound may only start after the player touches something.
    const wake = () => {
      this.audio.unlock();
      this.audio.setActive(this.state === 'playing');
    };
    window.addEventListener('pointerdown', wake, { once: true });
    window.addEventListener('keydown', wake, { once: true });
  }

  /** Where the attendant stood on a deck when the page was closed, until that deck is there again. */
  private aloft: { x: number; z: number; y: number } | null = null;
  private backUp(): void {
    const a = this.aloft!, s = this.session!, p = this.player.position, bike = s.ride.bike;
    if (Math.hypot(p.x - a.x, p.z - a.z) > 3) { this.aloft = null; return; }
    if (!s.world.isBuiltAt(a)) return;
    this.aloft = null;
    const y = s.world.collision.decks.heightAt(p.x, p.z, a.y + 0.3);
    if (y === null || y < 0.5) return;
    if (bike) bike.y = y;
    else this.player.place(p.x, p.z, this.player.heading, y);
    this.cam.snapTo(this.player.position, this.player.heading + Math.PI);
  }

  /** Remember the game in progress (`pas.player.v1`), in case the page is reloaded or opened again. */
  private saveLive(): void {
    const live = this.liveNow();
    if (live) SaveManager.saveLive(live);
  }

  private liveNow(): LiveShift | null {
    const s = this.session;
    if (!s || this.overIn > 0 || (this.state !== 'playing' && this.state !== 'paused')) return null;
    const cab = s.cabs.cab ?? this.rideFrom, p = cab ? s.cabs.door(cab) : this.scened?.scene.end ?? this.standAt ?? this.player.position; // beside it, should the ride itself not come back
    const g = s.data.frame.geo(p);
    return {
      location: s.data.location.id, city: s.border.current, lot: lotKey(s.data.location), x: p.x, z: p.z, ...(this.aloft ? { y: this.aloft.y } : yOf(p) > 0.5 && this.player.onDeck ? { y: Math.round(yOf(p) * 100) / 100 } : {}), heading: this.player.heading,
      lat: Math.round(g.lat * 1e7) / 1e7, lon: Math.round(g.lon * 1e7) / 1e7,
      timeRemaining: this.time.timed ? this.time.timeRemaining : -1, elapsed: this.elapsed,
      revenue: this.economy.revenue, transactions: this.economy.transactions,
      reputation: this.reputation, risk: this.risk, incidents: this.incidents, flashlight: this.flashlight.on,
      blood: this.blood, stamina: this.stamina.left, spent: this.stamina.spent, smokes: { sticks: this.smokes.sticks, puffs: this.smokes.puffs }, snacks: this.snacks, ...packClothes(this.clothes),
      spot: this.askedSpot, pin: this.pin, loans: s.ride.save(), ride: s.cabs.save(this.pumpPin),
    };
  }

  private pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.savePage(Date.now());
    this.input.setEnabled(false);
    this.audio.freeze(true); // every sound stops
    this.ui.setMapReady(true);
    this.ui.showScreen('pause');
  }

  private resume(): void {
    if (this.menuJedaOpen) {
      this.menuJedaOpen = false;
      this.ui.showScreen('menu');
      this.audio.freeze(false); // the menu has its own ambient sound
      return;
    }
    if (this.state !== 'paused' || this.refreshing) return;
    this.state = 'playing';
    this.savePage(null);
    this.ui.showScreen(null);
    this.input.setEnabled(!this.overIn);
    this.audio.freeze(false);
    this.audio.unlock(); // not started yet when Jeda came first
    this.audio.setActive(true);
  }

  /** Escape on the main menu (first page): show the same Jeda popup, muted, over the menu. */
  private pauseFromMenu(): void {
    if (this.state !== 'main-menu' || this.menuJedaOpen) return;
    this.menuJedaOpen = true;
    this.audio.freeze(true); // every sound stops, same as pausing a live session
    this.ui.setMapReady(false);
    this.ui.showScreen('pause');
  }

  private toMenu(): void {
    if (this.refreshing) {
      this.loadId++;
      this.endRefresh();
    }
    this.saveLive(); // a casual game is kept to go on with later
    SaveManager.clearTimed();
    SaveManager.savePage(null);
    this.menuJedaOpen = false;
    this.audio.freeze(false); // the menu has its own sounds
    this.state = 'main-menu';
    this.input.setEnabled(false);
    this.audio.setActive(false);
    this.hud.setVisible(false);
    this.hud.hidePrompt();
    this.ui.setBest(SaveManager.loadSummary());
    this.ui.showScreen('menu');
  }

  /** Seconds until the popup, once what the attendant was in has blown up; 0 while all is well. */
  private overIn = 0;
  private overWhy = '';
  /** Hits by vehicles still to be survived. */
  private blood: number = CONFIG.knock.lives;
  private smokes = new Smokes();
  /** Bought from a shelf and still in the pocket, the oldest first. */
  private snacks: string[] = [];
  private stamina = new Stamina();
  /** Where the feet are asked to go; out of breath they only walk. */
  private footwork(): MoveInput {
    const move = this.input.getMoveVector();
    return { ...move, sprint: move.sprint && !this.stamina.spent };
  }
  private cigarette = new Cigarette();

  /** Destroyed with the attendant still in it: the shift is lost, start again or leave. */
  private gameOver(): void {
    this.state = 'game-over';
    this.overIn = 0;
    this.hud.setVisible(false);
    this.hud.hidePrompt();
    this.ui.showGameOver(this.overWhy);
  }

  private endSession(): void {
    SaveManager.clearLive();
    this.state = 'session-complete';
    this.input.setEnabled(false);
    this.audio.setActive(false);
    this.hud.setVisible(false);
    this.hud.hidePrompt();

    this.checkTargets();
    const targets = this.targets;
    const target = this.shiftTarget;
    const stage = this.targetStage;
    // Without a timer there is no target: the money collected never decides the result.
    const open = targets.length === 0;
    const reached = !open && stage > 0 && !this.raided;
    // The bonus goes with the highest target reached.
    const bonus = reached ? Math.round(targets[stage - 1] * CONFIG.economy.targetBonusRatio) : 0;
    let rating = open
      ? (this.incidents === 0 ? 3 : this.incidents <= 2 ? 2 : 1)
      : stage >= 5 ? 3 : stage >= 2 ? 2 : 1;
    if (this.raided) rating = 1;
    this.economy.revenue += bonus;
    this.audio.fanfare(open ? !this.raided : reached);

    const prev = SaveManager.loadSummary();
    // Only a timed shift can be the best one: casual play has no category.
    const best = this.time.timed && this.economy.revenue > prev.bestRevenue;
    SaveManager.saveSummary({
      bestRevenue: best ? this.economy.revenue : prev.bestRevenue,
      category: best ? shiftCategory(this.time.duration / 60) : prev.category,
      lastRevenue: this.economy.revenue,
      lastRating: rating,
      totalSessions: prev.totalSessions + 1,
      reputation: this.reputation,
    });
    const summary: SummaryData = {
      title: tr(this.raided ? 'Kena Razia!' : open ? 'Jaga selesai' : stage >= targets.length ? 'Semua target tercapai!' : reached ? '{a} dari {b} target tercapai' : 'Jamnya habis', { a: stage, b: targets.length }),
      rating,
      revenue: this.economy.revenue,
      transactions: this.economy.completedTransactions,
      cars: this.economy.served('car'),
      motorcycles: this.economy.served('motorcycle'),
      incidents: this.incidents,
      reputation: this.reputation,
      target,
      targetStage: stage,
      targetCount: targets.length,
      bonus,
    };
    SaveManager.savePage({ at: 'summary', location: this.session!.data.location.id, summary });
    this.ui.showSummary(summary);
  }

  // --- Interaction and events -------------------------------------------

  private static readonly TREES = ['treeRound', 'treeTall', 'treeWide', 'palm', 'banana'];
  /** Sky, sun and the city's own lights follow the device clock. */
  private dayLight(): void {
    const part = dayPart(new Date().getHours()).key;
    this.scene.setDayPart(part);
    lightCity(this.mats, part === 'malam' ? 1 : part === 'sore' ? 0.55 : 0);
  }

  /** Every kind of pole: power and phone poles, street lamps, traffic lights, sign posts. */
  private static readonly POLES = ['pole', 'lamp', 'signal', 'signNoPark', 'signParking', 'billboard'];

  /** The nearest thing to do with P: buy clothes or shoes in their shop, a free seat, a bin or cone to kick, a tree or wall to lean on. */
  private findChore(): typeof this.chore {
    const pl = this.player;
    if (pl.riding || pl.seat || pl.leanSpot || pl.airborne) return null;
    const col = this.session!.world.collision;
    const { x, z, y } = pl.position;
    const room = col.indoors(x, z, y), shop = room && kindAt(room, y);
    if (y > LEVEL && !room) {
      const up = this.session!.bikeNear(x, z, y);
      return up && { kind: 'ride', ride: () => this.getOn(up.ride), label: tr(up.car ? 'Kemudikan {x}' : 'Naik {x}', { x: tr(up.label) }) };
    }
    // At the door of a shop, before anything else there is to do on the pavement.
    const way = y > LEVEL ? null : this.session!.doorNear(x, z);
    if (way && way.state !== 'open') return { kind: 'door', door: way.door, state: way.state, label: way.state === 'locked' ? tr('Pintunya terkunci') : way.state === 'blocked' ? tr('Pintunya terhalang') : tr('Masuk {x}', { x: [way.mart.kind, way.mart.upper].filter((k, i) => k || !i).map((k) => tr(k ? BOUTIQUES[k].door : 'minimarket')).join(' & ') }) };
    if (shop) return { kind: 'dress', shop, label: tr(BOUTIQUES[shop].buy) };
    const { cabs, border } = this.session!, cab = cabs.near(x, z);
    // An angkot goes where it likes: not in a shift that has to stay near its start.
    const takes = (v: Mover) => !border.zone || !isLine(v.def);
    if (cab && takes(cab)) return { kind: 'ride', ride: () => this.askCab(cab), label: tr('Naik {x}', { x: this.cabName(cab) }) };
    // It is only there for a moment: before anything that stays.
    const taxi = cabs.passing({ x, z });
    if (taxi && takes(taxi.v)) return { kind: 'hail', ...taxi, label: tr('Setop {x}', { x: this.cabName(taxi.v) }) };
    const bike = this.session!.bikeNear(x, z);
    if (bike) return { kind: 'ride', ride: () => this.getOn(bike.ride), label: tr(bike.car ? 'Kemudikan {x}' : 'Naik {x}', { x: tr(bike.label) }) };
    const seat = col.freeSeat(x, z, 1.4);
    if (seat) return { kind: 'sit', seat, label: tr('Duduk') };
    const bin = col.postNear(x, z, 0.9, ['bin']);
    if (bin) return { kind: 'kick', spot: bin, label: tr('Tendang tong sampah') };
    if (this.session!.coneNear(x, z)) return { kind: 'cone', label: tr('Tendang kerucut parkir') };
    const tree = col.postNear(x, z, 0.9, GameApp.TREES);
    if (tree) return { kind: 'lean', spot: tree, label: tr('Bersandar di pohon') };
    const pole = col.postNear(x, z, 0.9, GameApp.POLES);
    if (pole) return { kind: 'lean', spot: pole, label: tr('Bersandar di tiang') };
    const wall = col.wallNear(x, z, 0.9);
    if (wall) return { kind: 'lean', spot: wall, label: tr('Bersandar di tembok') };
    return null;
  }

  /** P: anything that is not parking work. Sit or get up, kick a bin, lean or stop leaning. */
  private act(): void {
    if (this.state !== 'playing' || this.player.down) return;
    if (this.scened) return this.scened.scene.skip();
    const pl = this.player;
    const ride = this.session!.ride;
    if (ride.bike) {
      ride.stopping = true; // brakes first when still rolling
      return;
    }
    if (this.session!.cabs.cab) {
      if (this.session!.cabs.line) return void this.hud.notify(tr('Sopirnya yang nentuin turun di mana, Bang.'), 'info');
      // The way there may lead round outside the circle.
      if (this.session!.border.room(pl.position) < 0) return void this.hud.notify(tr('Di sini di luar batas jaga. Tunggu sampai tujuan ya.'), 'info');
      return this.session!.cabs.leave();
    }
    if (pl.seat) return pl.standUp();
    if (pl.leanSpot) return pl.stopLeaning();
    if (this.chore?.kind === 'door') return this.enter(this.chore);
    if (this.food) return this.food.shelf ? this.shop(this.food.shelf, this.food.thank) : this.buy(this.food);
    const c = this.chore;
    if (!c) return;
    if (c.kind === 'ride') c.ride();
    else if (c.kind === 'hail') this.hail(c.v, c.s);
    else if (c.kind === 'sit') pl.sit(c.seat);
    else if (c.kind === 'lean') pl.leanOn(c.spot);
    else if (c.kind === 'cone') this.kickCone();
    else if (c.kind === 'dress') this.buyClothes(c.shop);
    else {
      pl.kick(c.spot);
      // The thump lands as the foot does.
      window.setTimeout(() => this.state === 'playing' && this.audio.bang(), 300);
    }
  }

  /** Open the door of a shop, when it lets itself be opened. */
  private enter({ door, state }: { door: ShopDoor; state: DoorState }): void {
    if (state === 'blocked') return void this.hud.notify(tr('Pintunya terhalang kendaraan. Tunggu sampai kosong.'), 'info');
    if (!openDoor(door)) return void this.hud.notify(tr('Pintunya terkunci. Tokonya tidak buka.'), 'info');
    this.player.gesture('interact', 0.5, { x: (door.a.x + door.b.x) / 2, z: (door.a.z + door.b.z) / 2 });
  }

  /** The cone flies off as the foot lands, further when running up to it. */
  private kickCone(): void {
    const s = this.session!;
    const pl = this.player;
    const at = pl.position;
    const cone = s.coneNear(at.x, at.z);
    if (!cone) return;
    const speed = 4.2 + Math.min(2.5, pl.speed * 0.5) + Math.random() * 0.8;
    pl.kick(cone.spot);
    window.setTimeout(() => {
      if (this.state !== 'playing' || this.session !== s) return;
      const now = s.coneNear(at.x, at.z);
      if (!now) return;
      now.kick(Math.atan2(now.spot.x - at.x, now.spot.z - at.z), speed);
      this.audio.cone(now.spot.x, now.spot.z, 1);
    }, 300);
  }

  /** What a cab is called: an angkot by the code of its line as well. */
  private cabName(v: Mover): string {
    return isLine(v.def) && v.code ? `${tr(v.def.label)} ${v.code}` : tr(v.def.label);
  }

  /** Waving a taxi, bajaj or angkot down: it pulls up near by. */
  private hail(v: TrafficVehicle, s: number): void {
    this.session!.cabStops.call(v, s);
    this.player.gesture('stop', 1.4, v.position);
    this.hud.notify(tr('{x} datang, tunggu di pinggir.', { x: this.cabName(v) }), 'info');
    this.asking = v;
  }
  /** Called, and still to ask where to. */
  private asking: TrafficVehicle | null = null;

  /** In, and the popup with the small map: the street stands still while the attendant picks a spot. Batal: out again. */
  private askCab(cab: Mover): void {
    if (isLine(cab.def)) return this.rideLine(cab);
    const s = this.session!, was = this.pin;
    this.state = 'paused';
    this.input.setEnabled(false);
    this.audio.freeze(true);
    this.rideFrom = cab;
    this.input.running = false;
    this.player.ridePassenger(s.cabs.seatIn(cab), 1); // seated at once: no time passes behind the popup
    this.ui.openRide(tr(cab.def.label), (go) => {
      this.rideFrom = null;
      this.resume();
      if (!go) {
        if (this.pin !== was) this.aim(was);
        const at = s.ride.stepOff(cab, s.world.collision, s.dynamic.movers, true);
        this.player.getOff(at.x, at.z);
        s.cabs.decline(cab);
        return;
      }
      s.cabs.board(cab, this.fuelStop(cab));
      this.remark(cab, CAB.go);
      this.sitOnBike();
      this.cam.recenter(this.player.heading);
    });
    this.rideMap.show({ ...this.mapState(true), pinFar: () => this.way.far(cab.axle, s.world.maps, true) });
    this.showRide();
  }
  /**
   * In an angkot or Jeklungko: no map, no asking where to. It keeps to its line, pulls up at its stops,
   * and the driver says at which one to get off: beside the pin, if there is one on the way. The tank is always full.
   */
  private rideLine(cab: Mover): void {
    const s = this.session!, line = lineOf(cab.code);
    this.input.running = false;
    this.hearStops(cab);
    s.cabs.board(cab);
    this.remark(cab, LINE.go);
    this.hud.notify(tr(this.pin ? 'Naik {x}{w}. Kalau lewat tujuanmu, sopirnya nurunin di situ; {p} tiap pemberhentian.' : 'Naik {x}{w}. Sopirnya yang nentuin turun di mana; {p} tiap pemberhentian.', { x: this.cabName(cab), w: line ? ` (${line.way})` : '', p: formatRupiah(CONFIG.angkot.fare) }), 'info');
    this.sitOnBike();
    this.cam.recenter(this.player.heading);
  }
  /** What the driver of an angkot calls out at every stop, and the fare so far. */
  private hearStops(cab: Mover): void {
    const s = this.session!;
    s.cabs.onStop = (n, of) => {
      if (n < of) this.remark(s.cabs.cab ?? cab, LINE.stop);
      this.hud.notify(tr('Pemberhentian {n}: ongkos {p}', { n, p: formatRupiah(lineFare(n)) }), 'info');
    };
  }
  /** The cab whose popup is open. */
  private rideFrom: Mover | null = null;
  private rideMap = (() => {
    const m = new BigMap((p) => void this.pickRide(p), 'ride-map', 'ride');
    // One of the buildings in view, chosen below the map: the nearest of its kind.
    m.onSpots = (spots, pin) => this.ui.rideSpots(spots, pin, this.player.position, (p) => {
      m.setPin(p);
      void this.pickRide(p);
    });
    return m;
  })();
  /** A spot in a city whose map did not come. */
  private rideLost: P2 | null = null;
  private async pickRide(p: P2 | null): Promise<void> {
    p = this.reachable(p, this.rideMap);
    this.aim(p);
    this.showRide();
    // In a city whose map is not here yet: that first.
    const s = this.session!, city = p && s.border.at(p);
    if (!p || !city || s.hasCity(city)) return;
    try {
      await s.openCity(city);
    } catch (err) {
      console.warn('[kota]', city, err);
      this.rideLost = p;
    }
    if (this.pin === p && this.session === s) this.aim(p);
  }
  private showRide(): void {
    const cab = this.rideFrom, s = this.session;
    if (!cab || !s) return;
    const at = s.cabs.start(cab), city = this.pin && s.border.at(this.pin);
    const way = city && !s.hasCity(city) ? (this.rideLost === this.pin ? null : undefined) : this.way.path(at, at.h, s.world.maps);
    const far = way && this.way.far(at, s.world.maps, true);
    this.ui.showRide(!!this.pin, way && { far: far!, fare: cabFare(cab.def, far!), rate: cabFare(cab.def, 1000) });
  }

  /** In the back of a cab: the driver does the rest. */
  private rideCab(dt: number): void {
    const s = this.session!, cab = s.cabs.cab!;
    const how = s.cabs.update(dt, this.pin, s.world.maps, (p) => this.way.path(p, p.h, s.world.maps),
      { aim: this.pumpPin, path: (p) => this.pumpWay.path(p, p.h, s.world.maps) });
    // Out of its bay it is another object: what the driver just said goes along.
    if (s.cabs.cab) for (const r of this.remarks) if (r.vehicle === cab) r.vehicle = s.cabs.cab;
    if (!how) return;
    this.toPump(null);
    const at = s.ride.stepOff(cab, s.world.collision, s.dynamic.movers, true);
    this.player.getOff(at.x, at.z);
    if (s.cabs.line) {
      // The driver said where: paid by the stops. A pin not reached stays where it was.
      this.payFare(cab, 0, lineFare(s.cabs.passed));
      if (how === 'nowhere') this.hud.notify(tr('Angkotnya nggak bisa lanjut. Turun di sini ya.'), 'warn');
      else this.remark(cab, LINE.there);
      if (how === 'there' && s.cabs.arrived && this.pin) {
        if (!this.atPin(this.pin, at) && Math.hypot(this.pin.x - at.x, this.pin.z - at.z) > 40) this.hud.notify(tr('Mobil cuma bisa sampai sini. Sisanya jalan kaki.'), 'info');
        else {
          this.aim(null);
          this.hud.notify(tr('Kamu sampai di tujuan.'), 'good');
        }
      }
      return;
    }
    this.payFare(cab, s.cabs.metres);
    if (how === 'nowhere') this.hud.notify(tr('Sopirnya nggak nemu jalan ke situ. Turun di sini ya.'), 'warn');
    if (how !== 'there') return;
    this.remark(cab, CAB.there);
    if (this.pin && !this.atPin(this.pin, at) && Math.hypot(this.pin.x - at.x, this.pin.z - at.z) > 40) this.hud.notify(tr('Mobil cuma bisa sampai sini. Sisanya jalan kaki.'), 'info');
    else if (this.pin) {
      this.aim(null);
      this.hud.notify(tr('Kamu sampai di tujuan.'), 'good');
    }
  }

  private getOn(ride: () => void): void {
    this.input.running = false;
    ride();
    this.sitOnBike();
    this.cam.recenter(this.player.heading);
  }

  /** The horn, or a bicycle's bell, of what the attendant is driving. */
  private honk(): void {
    const m = this.session?.ride.bike;
    if (this.state !== 'playing' || !m || performance.now() - this.honkedAt < 500) return;
    this.honkedAt = performance.now();
    this.audio.horn(m.axle.x, m.axle.z, m.def, true);
    this.session!.honked(m);
  }

  /** Buttons and dial for what is being driven, or back to walking. */
  private showDrive(): void {
    const m = this.session!.ride.bike;
    const kind = !m ? null : m.def.pedal ? 'bicycle' : m.def.type === 'motorcycle' ? 'moto' : 'car';
    this.hud.setDrive(kind, m ? Math.abs(m.v) * 3.6 : 0, m?.fuel, !!m && m.fuel < CONFIG.fuel.low);
  }

  /** Keep the attendant in the saddle, or at the wheel, of what is drawn this frame. */
  private sitOnBike(): void {
    const s = this.session!, seat = s.cabs.seat;
    if (seat) return this.player.ridePassenger(seat, this.state === 'playing' ? this.step : 0);
    const bike = s.ride.bike;
    const view = bike && s.viewOf(bike);
    if (!view) return;
    if (bike.def.type === 'motorcycle') return this.player.rideOn((at) => view.saddle(at), bike.axle.h);
    const middle = bike.position;
    this.player.drive(middle.x, middle.z, bike.axle.h, bike.y);
  }

  /** Driving: W/S to go and brake, A/D to steer, Shift for the horn. */
  private driveBike(dt: number, people: Person[]): void {
    if (this.overIn > 0) return; // nothing left to drive
    const s = this.session!;
    const ride = s.ride;
    const move = this.input.getMoveVector();
    ride.update(dt, Math.sign(move.y), this.input.turn, s.world.collision, s.dynamic.near(ride.bike!), s.people.cartBodies(), people);
    this.mindBan(ride.refused, dt);
    for (const o of ride.bumped) {
      if (ride.pace > CONFIG.knock.speed) knockOver(o as Person, ride.bike!);
      s.people.bump(o as Person, this.player.position);
    }
    if (ride.crash) this.crashed(ride.crash);
    if (!ride.bike!.def.pedal) {
      this.pumpNear = this.overIn <= 0 && ride.atPump(s.world.pumps);
      if (!this.pumpNear) this.fuelling = this.fuelPaid = false; // drove off, maybe with the job half done
      this.mindFuel(ride.bike!, this.fuelling);
      if (this.fuelling && !ride.refuel(dt)) this.fuelling = this.fuelPaid = false;
    }
    if (isWreck(ride.bike!) || !ride.stopping || Math.abs(ride.bike!.v) > 0.15) return;
    const height = ride.bike!.y;
    const at = ride.stepOff(ride.bike!, s.world.collision, s.dynamic.near(ride.bike!));
    this.fuelling = this.fuelPaid = this.pumpNear = false;
    ride.dismount();
    this.player.getOff(at.x, at.z, s.world.collision.decks.heightAt(at.x, at.z, height) ?? 0);
  }

  /** Said once in a while to whoever tries to take a motorbike, bajaj or angkot up a ramp. */
  private banSaid = 0;
  private mindBan(refused: boolean, dt: number): void {
    this.banSaid = Math.max(0, this.banSaid - dt);
    if (!refused || this.banSaid > 0) return;
    this.banSaid = 6;
    this.hud.notify(tr('Kendaraan ini dilarang masuk tol dan jalan layang. Pakai mobil, atau jalan kaki.'), 'warn');
  }

  /** Beside a pump, and petrol going in: started and stopped with E. */
  private pumpNear = false;
  private fuelling = false;
  private fuelPaid = false;
  /** What was last said about the petrol of what is driven. */
  private fuelSaid: { m: Mover; what: 'ok' | 'low' | 'empty' | 'filling' } | null = null;

  /** A word when the tank runs low or dry, and at the pump. */
  private mindFuel(m: Mover, filling: boolean): void {
    const was = this.fuelSaid?.m === m ? this.fuelSaid.what : 'ok';
    const what = filling ? 'filling' : m.fuel <= 0 ? 'empty' : m.fuel < CONFIG.fuel.low ? 'low' : 'ok';
    this.fuelSaid = { m, what };
    if (what === was) return;
    if (what === 'filling') this.hud.notify(tr('Isi bensin…'), 'good');
    else if (what === 'empty') this.hud.notify(tr('Bensin habis! Cari kendaraan lain.'), 'bad');
    else if (what === 'low') this.hud.notify(tr('Bensin mau habis. Isi di pom bensin: berhenti di samping pompanya.'), 'warn');
    else if (was === 'filling' && m.fuel >= 0.99) this.hud.notify(tr('Tangki penuh.'), 'good');
  }

  /** Run over on foot: down on the ground for a moment, and the driver stops. */
  private knocked(hit: NonNullable<PlayerController['struck']>): void {
    this.player.knockDown(hit.nx, hit.nz, hit.force);
    this.audio.crash(hit.force * 0.5);
    this.hud.notify(tr('Ketabrak {x}! Awas, lihat kanan kiri.', { x: tr(hit.by.def.label) }), 'bad');
    hit.by.shake();
    this.hurt();
    this.player.dead = this.blood <= 0;
  }

  /** Hit by a vehicle, on foot or in one: a tenth of their blood, and the last of it is the end. */
  private hurt(): void {
    this.blood = Math.max(0, this.blood - 1);
    if (!this.blood) this.lose(tr('Kamu ketabrak kendaraan {n} kali dan nggak selamat.', { n: CONFIG.knock.lives }), 2.4);
  }

  /** The shift is lost: a moment to see it, then the popup. A reload does not undo it. */
  private lose(why: string, seconds: number): void {
    this.overWhy = why;
    this.overIn = seconds;
    this.input.setEnabled(false);
    SaveManager.clearLive();
    SaveManager.savePage({ at: 'over', location: this.session!.data.location.id, why });
  }

  /** I: a puff, with both feet on the ground or on a seat. */
  private smoke(): void {
    if (this.state !== 'playing' || !this.session || this.scened || this.player.riding || this.player.down) return;
    if (this.player.eater.eating) return void this.hud.notify(tr('Habisin dulu yang lagi dimakan.'), 'warn');
    const p = this.smokes.puff();
    if (!p) return;
    this.audio.smoke(p.lit);
    if (!p.done) return;
    const n = this.smokes.sticks;
    this.hud.notify(n ? tr('Sebatang habis. Sisa {n} batang.', { n }) : tr('Rokoknya habis.'), 'warn');
  }

  /** F: the next thing out of the pocket, or what is being eaten put away. */
  private eat(): void {
    if (this.state !== 'playing' || !this.session || this.scened || this.player.riding || this.player.down) return;
    const { eater } = this.player;
    if (eater.eating) return eater.stop();
    if (this.snacks.length && eater.start(this.snacks[0], true)) this.snacks.shift();
  }

  /** A hit: the noise of it, everyone near starts, and a word when the vehicle is going or gone. */
  private crashed(c: Crash): void {
    const s = this.session!, m = s.ride.bike!;
    this.audio.crash(c.force);
    for (const d of c.destroyed) {
      if (!d.def.pedal) this.audio.explosion();
      s.destroyed(d);
    }
    if (c.other) s.honked(m);
    if (c.ran && !isWreck(m)) this.hurt();
    if (c.ran && !isWreck(m)) this.hud.notify(tr('Ditabrak {x}!', { x: tr(c.other!.def.label) }), 'bad');
    if (isWreck(m)) {
      this.lose(tr('{x} hancur, dan kamu ikut jadi korban.', { x: tr(m.def.label) }), 1.8);
    } else if (!m.def.pedal && m.hits === (m.def.type === 'motorcycle' ? CONFIG.damage.bike : CONFIG.damage.car).smoke) {
      this.hud.notify(tr('Mesinnya berasap! Tabrak {n} kali lagi, hancur.', { n: lasts(m) - m.hits }), 'warn');
    }
  }

  /** Food from a cart or stall (P), paid from the money collected. */
  private buy(f: { name: string; price: number; at?: P2; thank: () => void }): void {
    const { eater } = this.player;
    if (eater.eating && eatable(f.name)) return this.hud.notify(tr('Habisin dulu yang lagi dimakan.'), 'warn');
    if (!this.pay(f.price)) return;
    this.boughtAt = this.elapsed;
    // Taken from the seller's hands and eaten on the spot; what is not for eating there is only bought.
    if (eater.start(f.name, false)) this.player.gesture('stand', 1.1, f.at);
    else this.player.gesture('interact', 0.9, f.at);
    this.hud.notify(tr('Beli {x}: -{p}', { x: tr(f.name), p: formatRupiah(f.price) }), 'warn');
    // The seller stops, waves and says thanks in a bubble.
    f.thank();
  }

  /** Out of the money collected so far; false, with a word about it, when that is not enough. */
  /**
   * Further than a full tank of this cab goes: its driver fills up at the nearest pump first.
   * True when there is a pump to go to.
   */
  private fuelStop(cab: Mover): boolean {
    const s = this.session!;
    this.hearPump();
    const at = s.cabs.start(cab);
    if (this.way.far(at, s.world.maps, true) <= tankRange(cab.def)) return false;
    let best: P2 | null = null;
    for (const p of s.world.pumps) if (!best || Math.hypot(p.x - at.x, p.z - at.z) < Math.hypot(best.x - at.x, best.z - at.z)) best = p;
    this.toPump(best);
    return !!best;
  }
  /** What is said of the stop at a pump. */
  private hearPump(): void {
    this.session!.cabs.onRefill = (stage) => {
      if (stage === 'go') this.hud.notify(tr('Jauh nih, sopirnya isi bensin dulu.'), 'info');
      else if (stage === 'fill') this.hud.notify(tr('Sopirnya lagi isi bensin…'), 'info');
      else {
        this.toPump(null);
        this.hud.notify(tr('Tangki penuh, lanjut jalan.'), 'good');
      }
    };
  }
  /** Where the cab fills up on the way, if anywhere. */
  private pumpPin: P2 | null = null;
  private pumpWay = new Way((at) => this.session!.streetsBy(at), () => {});
  private toPump(p: P2 | null): void {
    this.pumpPin = p;
    void this.pumpWay.to(p);
  }

  /**
   * Out of a taxi or bajaj: the meter, or all there is when that is not enough.
   * Off an angkot or JakLingko: always the whole fare; what the money does not cover is a debt
   * (money below zero), paid off first by whatever comes in next.
   */
  private payFare(cab: Mover, metres: number, fare = cabFare(cab.def, metres)): void {
    if (!fare) return;
    if (isLine(cab.def)) {
      const had = this.economy.revenue;
      this.economy.revenue -= fare;
      this.audio.coins();
      const x = this.cabName(cab);
      if (had >= fare) this.hud.notify(tr('Bayar {x}: -{p}', { x, p: formatRupiah(fare) }), 'warn');
      else this.hud.notify(tr('Ongkos {x} {p}, uangnya kurang. Utang {d}, dipotong dari uang parkir berikutnya.', { x, p: formatRupiah(fare), d: formatRupiah(fare - Math.max(0, had)) }), 'warn');
      return;
    }
    const paid = Math.max(0, Math.min(fare, this.economy.revenue));
    this.economy.revenue -= paid;
    if (paid) this.audio.coins();
    const x = this.cabName(cab);
    if (paid === fare) this.hud.notify(tr('Bayar {x}: -{p}', { x, p: formatRupiah(fare) }), 'warn');
    else this.hud.notify(tr('Ongkos {x} {p}, uangnya cuma {y}. Sopirnya ambil semua.', { x, p: formatRupiah(fare), y: formatRupiah(paid) }), 'warn');
  }

  private pay(price: number): boolean {
    if (this.economy.revenue < price) {
      this.hud.notify(tr('Uangnya kurang: perlu {x}, baru ada {y}.', { x: formatRupiah(price), y: formatRupiah(this.economy.revenue) }), 'warn');
      return false;
    }
    this.economy.revenue -= price;
    this.audio.coins();
    return true;
  }

  /** At a minimarket or warung (P): pick from the shelf while the street stands still, and pay for it all at once. */
  private shop(where: 'Minimarket' | 'Warung', thank: () => void): void {
    this.state = 'paused';
    this.input.setEnabled(false);
    this.audio.freeze(true);
    this.ui.openShop(tr('Belanja di {x}', { x: tr(where) }), this.economy.revenue, (basket) => {
      this.resume();
      if (!basket || !this.pay(basketTotal(basket))) return;
      this.boughtAt = this.elapsed;
      this.player.gesture('interact', 0.9);
      const kinds = SHOP_GOODS.filter((_, i) => basket[i]), n = basketCount(basket);
      this.hud.notify(tr('Beli {x}: -{p}', { x: kinds.length > 1 ? tr('{n} barang', { n }) : tr(kinds[0].name) + (n > 1 ? ` ×${n}` : ''), p: formatRupiah(basketTotal(basket)) }), 'warn');
      const packs = basketPacks(basket);
      if (packs) {
        this.smokes.sticks += packs * CONFIG.smoke.sticks;
        this.hud.notify(tr(TOUCH ? 'Punya {n} batang rokok. Tekan tombol rokok buat ngerokok.' : 'Punya {n} batang rokok. Tekan I buat ngerokok.', { n: this.smokes.sticks }), 'good');
      }
      const food = SHOP_GOODS.flatMap((g, i) => (eatable(g.name) ? Array.from({ length: basket[i] }, () => g.name) : []));
      if (food.length) {
        this.snacks.push(...food);
        this.eatNext = !this.player.eater.eating;
        const more = this.snacks.length - (this.eatNext ? 1 : 0);
        if (more) this.hud.notify(tr(TOUCH ? 'Ada {n} jajanan lagi di saku. Tekan tombol mangkuk buat makan atau minum.' : 'Ada {n} jajanan lagi di saku. Tekan F buat makan atau minum.', { n: more }), 'good');
      }
      thank();
    });
  }
  /** The first of what was just bought is eaten as soon as it is paid. */
  private eatNext = false;

  /** Ctrl+Shift+C: type a cheat code while the street stands still. */
  private openCheat(): void {
    if (this.state !== 'playing' || this.overIn > 0) return;
    this.state = 'paused';
    this.input.setEnabled(false);
    this.audio.freeze(true);
    let works: (() => void) | undefined;
    this.ui.openCheat((code) => !!(works = this.cheats[code]), () => {
      this.resume();
      works?.();
    });
  }

  /** What each cheat code does. */
  private readonly cheats: Record<string, () => void> = {
    BIGMONEY: () => {
      this.economy.revenue = 999_999_999;
      // Every target is reached at once: only the last one is announced.
      this.targetStage = Math.max(this.targetStage, this.targets.length - 1);
      this.audio.coins();
      this.hud.notify(tr('Cheat masuk: uang jadi {x}.', { x: formatRupiah(this.economy.revenue) }), 'good');
      this.saveLive();
    },
    // Typed again it goes off.
    HIGHJUMP: () => {
      const on = (this.player.highJump = !this.player.highJump);
      this.hud.notify(on ? tr('Cheat masuk: lompat setinggi {n} meter.', { n: CONFIG.player.highJump }) : tr('Cheat mati: lompat biasa lagi.'), 'good');
    },
    SPEEDUP: () => {
      const on = (this.player.speedUp = !this.player.speedUp);
      this.hud.notify(on ? tr('Cheat masuk: lari {n} km/jam.', { n: Math.round(CONFIG.player.speedUp * 3.6) }) : tr('Cheat mati: lari biasa lagi.'), 'good');
    },
  };

  /** The outfits and single pieces the attendant has in this game (`cleanClothes`). */
  private clothes: string[] = [];

  /** In a clothes shop (P): buy another outfit, or pieces of several, in a shoe shop other shoes, at a barber's a haircut, while the street stands still, and put it on; what they have is only put on. */
  private buyClothes(shop: Boutique): void {
    const at = this.player.position, room = this.session!.world.collision.martAt(at.x, at.z), floor = room ? storeyAt(room, at.y) : 0;
    const nearest = <T extends P2>(l: readonly T[]): T | undefined => [...l].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0];
    const chair = shop === 'barber' ? nearest((room?.chairs ?? []).filter((c) => c.storey === floor)) : undefined;
    // At a barber's they sit down first, and get up again when it is done.
    if (chair && room) {
      if (chair.by) return void this.hud.notify(tr('Sebentar, kursinya masih dipakai.'), 'info');
      const y = room.floor + floor * (room.rise ?? 0), col = this.session!.world.collision;
      const way = wayThrough(room.room, (x, z) => col.blocked(x, z, 0.24, y), at, chair.beside);
      Object.assign(chair, { by: this, busy: true, tended: false });
      const { down, up, sit } = inChair(chair, { x: at.x, z: at.z, h: this.player.heading }, way, () => !!chair.tended);
      return this.lead(room, floor, down, () => {
        this.inSeat = { sit, y };
        this.openShop(shop, () => {
          this.inSeat = null;
          sit.leave();
          this.lead(room, floor, up, () => Object.assign(chair, { by: null, busy: false }));
        });
      });
    }
    const booth = shop === 'clothes' ? nearest((room?.booths ?? []).filter((b) => b.storey === floor)) : undefined;
    this.openShop(shop, (changed) => {
      if (changed && booth && room) this.lead(room, floor, leaveBooth(booth, () => !this.player.changing));
    });
  }

  /** A short scene in a shop, if any: the attendant is led, the camera looks on, and the street goes on. */
  private scened: { scene: ShopScene; y: number; then?: () => void } | null = null;
  /** Sitting in the barber's chair while the popup is open: where they will stand afterwards, for a game saved meanwhile. */
  private standAt: P2 | null = null;
  /** The same: they breathe and look about while the rest of the street stands still. */
  private inSeat: { sit: ChairSit; y: number } | null = null;
  private lead(room: Mart, storey: number, scene: ShopScene, then?: () => void): void {
    const y = room.floor + storey * (room.rise ?? 0);
    Object.assign(this.player.floors, { storey, flight: null });
    this.scened = { scene, y, then };
    this.standAt = null;
    this.staged = false;
    this.playScene(0);
  }
  /** The camera has taken its place for the scene. */
  private staged = false;
  private playScene(dt: number): void {
    const { scene, y, then } = this.scened!, at = scene.step(dt);
    if (at) {
      if (scene.staged && !this.staged) this.cam.stage(new THREE.Vector3(scene.focus.x, y, scene.focus.z), scene.azimuth, scene.distance);
      this.staged = scene.staged;
      return this.player.lead(dt, at, y);
    }
    this.scened = null;
    this.standAt = scene.end;
    then?.();
    if (this.inSeat) return; // the popup; the camera stays
    this.standAt = null;
    this.player.lead(dt, { ...scene.end, speed: 0, poise: null }, y);
    this.cam.unstage();
  }

  /** The popup of a shop, and what comes of it; `after` tells whether they put something on. */
  private openShop(shop: Boutique, after: (changed: boolean) => void): void {
    this.state = 'paused';
    this.input.setEnabled(false);
    this.audio.freeze(true);
    const me = SaveManager.loadCharacter();
    this.ui.openWardrobe(shop, me, this.clothes, this.economy.revenue, (choice) => {
      this.resume();
      if (!choice || (choice.price && !this.pay(choice.price))) return after(false);
      const c = { ...me, ...choice.wear };
      SaveManager.saveCharacter(c);
      this.applyCharacter(c);
      this.clothes = cleanClothes(this.clothes, c);
      const at = this.player.position, p = { x: at.x, y: at.y, z: at.z }; // before the scene moves them
      after(true);
      this.saveLive(); // the money goes with the clothes, whatever happens next
      if (!choice.price) return void this.hud.notify(tr('Sekarang pakai {x}.', { x: choice.name }), 'good');
      this.hud.notify(tr(shop === 'barber' ? 'Potong rambut {x}: -{p}' : 'Beli {x}: -{p}', { x: choice.name, p: formatRupiah(choice.price) }), 'warn');
      if (shop === 'barber' && wearing(me).hat) this.hud.notify(tr('Topinya dilepas dulu, biar kelihatan.'), 'good');
      const m = this.session!.world.collision.martAt(p.x, p.z);
      const tills = (m?.cashiers ?? []).filter((c) => (c.storey ?? 0) === (m!.upper ? storeyAt(m!, p.y) : 0)).map((c) => c.till);
      const far = (o: (typeof tills)[number]) => Math.hypot(o.at.x - p.x, o.at.z - p.z);
      const till = [...tills].sort((a, b) => far(a) - far(b))[0];
      if (till) till.sold++; // the cashier there says thanks
    });
  }

  private interact(): void {
    const t = this.target;
    const s = this.session;
    if (this.state === 'playing' && s?.ride.bike && this.pumpNear) {
      const m = s.ride.bike;
      if (this.fuelling) this.fuelling = false;
      else if (m.fuel < 0.99 && (this.fuelPaid || this.pay(fuelPrice(m.def)))) {
        // Paid once a visit: after a stop it goes on for the same money.
        if (!this.fuelPaid) this.hud.notify(tr('Beli {x}: -{p}', { x: tr('Bensin'), p: formatRupiah(fuelPrice(m.def)) }), 'warn');
        this.fuelling = this.fuelPaid = true;
      }
      return;
    }
    if (this.state !== 'playing' || !s || this.player.riding || this.player.down) return; // hands on the bars, or flat on the ground
    if (!t && this.askTarget) {
      const v = this.askTarget.v;
      s.areas.direct(this.askTarget);
      this.askTarget = null;
      this.player.gesture('direct', 1.5, v.position);
      this.audio.whistle();
      return;
    }
    if (!t && this.stallTarget) {
      // Parking money from a car at a food stall or in another parking area, as at the lot.
      const st = this.stallTarget;
      const v = st.v;
      const txn = this.economy.collect({
        vehicleId: v.id, vehicleKey: v.key, vehicleType: v.def.type, bayId: st.where,
        startedAt: this.elapsed, paidAt: this.elapsed, service: 0.5 + Math.random() * 0.3, fee: st.fee,
      });
      st.pay();
      this.stallTarget = null;
      this.player.gesture('interact', 0.9, v.position);
      this.remark(v, PAY);
      this.audio.coins();
      this.hud.notify(`+${formatRupiah(txn.amount + txn.tip)}${txn.tip ? ` ${tr('(dapet tip {x})', { x: formatRupiah(txn.tip) })}` : ''}`, 'good');
      return;
    }
    if (!t) {
      // Nobody to serve: the attendant still waves traffic on with a whistle.
      this.player.gesture('direct', 1.3);
      this.audio.whistle(Math.random() < 0.6);
      return;
    }
    const v = t.vehicle;
    const at = v.position;
    if (t.kind === 'direct' && t.bay && s.vehicles.direct(v, t.bay, this.elapsed)) {
      this.player.gesture('direct', 1.5, at);
      this.audio.whistle();
    } else if (t.kind === 'refuse') {
      v.sendAway();
      this.adjustReputation(CONFIG.reputation.refused);
      this.player.gesture('stop', 1.2, at);
      this.audio.whistle(false);
      this.hud.notify(tr('{x} disuruh cari parkir lain.', { x: tr(v.def.label) }), 'warn');
    } else if (t.kind === 'fix') {
      v.fixParking();
      this.player.gesture('direct', 1.4, at);
      this.audio.whistle(false);
    } else if (t.kind === 'pay') {
      const quality = v.check?.quality ?? 0.5;
      const prompt = clamp(1 - v.waited / v.def.patience, 0, 1);
      const txn = this.economy.collect({
        vehicleId: v.id, vehicleKey: v.key, vehicleType: v.def.type, bayId: v.bay?.id ?? '-',
        startedAt: v.startedAt, paidAt: this.elapsed, service: quality * 0.6 + prompt * 0.4,
      });
      v.pay(this.elapsed);
      this.adjustReputation(CONFIG.reputation.goodPayment);
      this.player.gesture('interact', 0.9, at);
      this.remark(v, PAY);
      this.audio.coins();
      this.hud.notify(`+${formatRupiah(txn.amount + txn.tip)}${txn.tip ? ` ${tr('(dapet tip {x})', { x: formatRupiah(txn.tip) })}` : ''}`, 'good');
    }
  }

  private onVehicleEvent(type: VehicleEvent, v: Vehicle): void {
    if (!this.onDuty) {
      // Free parking: nobody to praise or blame, but drivers do remark on it.
      if (type === 'parked' && Math.random() < 0.7) this.remark(v, FREE_PARKED);
      else if (type === 'customerReturning' && Math.random() < 0.4) this.remark(v, FREE_LEAVING);
      return;
    }
    const R = CONFIG.reputation;
    switch (type) {
      case 'parked': {
        const perfect = (v.check?.quality ?? 0) > 0.85;
        this.adjustReputation(perfect ? R.perfectPark : R.goodPark);
        this.session!.parkingResult(v.bay!, true);
        this.audio.parked(perfect);
        this.hud.notifyDuty(tr(perfect ? '{bay}: rapi banget!' : '{bay}: lumayan rapi.', { bay: v.bay!.id }), 'good');
        break;
      }
      case 'misparked': {
        this.adjustReputation(R.misparked);
        this.adjustRisk(CONFIG.risk.perMisparked);
        this.session!.parkingResult(v.bay!, false);
        this.audio.bad();
        const why = v.check?.faults.includes('out-of-bounds') ? 'kelewatan garis' : v.check?.faults.includes('collision') ? 'nempel kendaraan lain' : 'miring';
        this.hud.notifyDuty(`${v.bay!.id}: ${tr(why)}.`, 'warn');
        break;
      }
      case 'angryLeave':
        this.incidents++;
        this.adjustReputation(R.angryLeave);
        this.hud.notifyDuty(tr('{x} kabur, capek nunggu.', { x: tr(v.def.label) }), 'bad');
        this.adjustRisk(CONFIG.risk.perAngryLeave);
        break;
      case 'unpaid':
        this.incidents++;
        this.adjustReputation(R.unpaid);
        this.audio.bad();
        this.hud.notifyDuty(tr('{x} pergi nggak bayar.', { x: tr(v.def.label) }), 'bad');
        this.adjustRisk(CONFIG.risk.perUnpaid);
        break;
      default:
        break;
    }
  }

  private adjustReputation(delta: number): void {
    this.reputation = clamp(this.reputation + delta, CONFIG.reputation.min, CONFIG.reputation.max);
  }

  private adjustRisk(delta: number): void {
    this.risk = clamp(this.risk + delta, 0, CONFIG.risk.max);
    if (this.risk >= CONFIG.risk.raidThreshold) this.raided = true; // ends the session this frame
  }

  /** Holding E near a manoeuvring vehicle talks the driver into the bay. */
  private guide(dt: number): void {
    const t = this.target;
    const v = t?.kind === 'guide' && this.input.interactHeld ? t.vehicle : null;
    if (this.guiding && this.guiding !== v) {
      this.guiding.guided = false;
      this.hud.hideCallout();
    }
    if (v && v !== this.guiding) this.callTimer = 0;
    this.guiding = v;
    if (!v) return;
    v.guided = true;
    const left = v.manoeuvreLeft;
    this.player.gesture(left < 0.6 ? 'stop' : 'direct', 0.25, v.position);
    this.callTimer -= dt;
    if (this.callTimer <= 0) {
      this.callTimer = 1.05;
      const e = v.lateralError;
      this.hud.callout(tr(left < 0.6 ? 'Hop!' : Math.abs(e) > 0.1 ? (e > 0 ? 'Kiri… kiri…' : 'Kanan… kanan…') : 'Terus… terus…'));
      this.audio.whistle(left >= 0.6);
    }
  }

  // --- Loop -------------------------------------------------------------

  private loop = (t = performance.now()): void => {
    requestAnimationFrame(this.loop);
    if (this.state === 'playing' && !this.scene.pace.due(t)) return;
    const began = performance.now();
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05); // clamp hitches so nothing tunnels
    const s = this.session;
    if (this.state === 'error') return;
    if (!s) {
      // No map yet: the game cover fills the menu, so there is nothing to draw.
      return;
    }

    // Whatever led here: the street is silent unless a shift is being played.
    this.audio.setActive(this.state === 'playing');
    if (TOUCH) keepAwake(this.state === 'playing');
    // The cover hides the street behind the menu: draw a moment of it, so all
    // is compiled before the shift starts, then rest.
    // While a new street is being built the last picture of the old one stays: both are in the scene.
    if (this.state === 'loading' || this.refreshing || (this.state === 'main-menu' && this.warm > 1.5)) return;
    this.warm += dt;
    if (this.state === 'playing') {
      this.play(dt);
      this.weather.update(Math.min(raw, 1)); // real seconds, also when frames run long
    } else if (this.state === 'game-over') {
      // The wreck burns on behind the popup.
      s.update(dt, this.player.position, this.player.position, false, null);
    } else if (this.inSeat && this.state === 'paused') {
      const { sit, y } = this.inSeat;
      this.player.lead(dt, sit.step(dt), y);
      s.tend(dt, this.player.position);
    } else if (this.state !== 'paused') {
      this.menuTime += this.ui.getSettings().reducedMotion ? 0 : dt;
      s.update(dt, { x: 0, z: -200 }, { x: 0, z: 0 }, false, null);
      this.cam.showcase(this.menuTime);
      // The menu backdrop follows the device clock too: dusk at sore, dark at malam.
      this.dayLight();
      this.scene.setTime(this.time.clockMinutes);
      this.scene.follow(0, 0);
      this.player.human.group.visible = false;
    }
    const simmed = performance.now();
    this.scene.look();
    s.skyline(this.scene.camera, this.scene.scene.fog as THREE.Fog);
    s.cull(this.scene.sees);
    this.scene.render(this.state === 'paused');
    if (this.state === 'playing') this.scene.adapt(raw, performance.now() - began);
    if (this.perf) this.measure(raw, simmed - began, performance.now() - simmed);
  };

  /** Numbers on screen with ?perf=1 (src/ui/PerfOverlay.ts). */
  private perf: PerfOverlay | null = null;
  private measure(dt: number, sim: number, draw: number): void {
    const r = this.scene.renderer, info = r.info.render, s = this.session!, size = r.getDrawingBufferSize(this.bufferSize);
    this.perf!.frame({
      dt, sim, draw, calls: info.calls, triangles: info.triangles, pixels: (size.x * size.y) / 1e6,
      ...this.scene.relieved, quality: ABOUT[GRAPHICS.quality].name,
      traffic: s.dynamic.movers.length, people: s.people.walkers.length,
    }, this.state === 'playing');
  }
  private bufferSize = new THREE.Vector2();

  /** Seconds since the last frame. */
  private step = 0;
  private play(dt: number): void {
    const s = this.session!;
    const p = this.player.position;
    this.step = dt;
    this.updateDuty();
    this.elapsed += dt;
    // The shift clock only runs while someone minds the lot.
    if (this.onDuty) this.time.update(dt);
    this.checkTargets();
    this.liveTimer -= dt;
    if (this.liveTimer <= 0) {
      this.liveTimer = 2;
      this.saveLive();
    }
    this.dayLight();
    this.scene.setTime(this.time.clockMinutes);
    s.highways.hour = (this.time.clockMinutes / 60) % 24;

    const look = this.input.consumeLook();
    const zoom = this.input.consumeZoom();
    if (!this.scened) {
      this.cam.look(look.dx, look.dy);
      this.cam.zoom(zoom);
    }
    // Everyone on foot nearby is solid to the attendant.
    const bodies: Person[] = [];
    const near = s.ride.bike ? 5 : 3;
    for (const w of s.people.walkers) if (w.cab !== 'in' && Math.abs(w.x - p.x) < near && Math.abs(w.z - p.z) < near) bodies.push(w);
    for (const c of s.people.customers.values()) if (c.person.visible && Math.abs(c.person.x - p.x) < near && Math.abs(c.person.z - p.z) < near) bodies.push(c.person);
    for (const d of [...s.stops.people, ...s.areas.people, ...s.victims]) if (Math.abs(d.x - p.x) < near && Math.abs(d.z - p.z) < near) bodies.push(d);
    // Before anything moves, so a cart gives way instead of stopping the vehicle.
    for (const c of s.breakCarts(s.ride.bike, dt)) {
      if (c.mine || Math.hypot(c.x - p.x, c.z - p.z) < 60) this.audio.crash(c.mine ? 8 : 4);
      if (c.mine) this.hud.notify(tr('Gerobaknya hancur, penjualnya kabur!'), 'warn');
    }
    const riding = !!s.ride.bike || !!s.cabs.cab;
    if (s.ride.bike) this.driveBike(dt, bodies);
    else if (s.cabs.cab) this.rideCab(dt);
    else if (this.scened) {
      this.playScene(dt);
      if ((this.state as AppState) !== 'playing') return; // sat down: the popup is open
    } else this.player.update(dt, this.footwork(), this.cam.forward, this.cam.right, s.world.collision, s.dynamic.near(this.player.position), s.people.cartBodies(), bodies);
    if (this.stamina.update(dt, !riding && this.player.running)) this.hud.notify(tr('Capek lari terus. Jalan dulu, nanti kuat lari lagi.'), 'warn');
    if (!riding && this.player.struck) this.knocked(this.player.struck);
    s.dynamic.fallen = riding ? null : this.player.lying;
    if (!riding) for (const o of this.player.bumped) s.people.bump(o as Person, p);
    this.holdBumped();
    if (this.aloft) this.backUp();
    // Out at sea from the start (an old save, a spot asked for in the address): back on land.
    if (!s.cabs.cab && p.y < 1 && s.world.collision.seaAt(p.x, p.z) && s.world.isBuiltAt(p)) {
      const land = s.world.collision.landing(p.x, p.z);
      if (land && s.ride.bike) Object.assign(s.ride.bike.axle, land);
      else if (land) this.player.place(land.x, land.z, this.player.heading);
      if (land) this.cam.snapTo(this.player.position, this.player.heading + Math.PI);
    }
    // The attendant leaves wet prints too after stepping through water (not mid-jump).
    if (!this.player.airborne && !this.player.riding) s.footprints.track(this.player, p.x, p.z, this.player.heading, this.player.speed, p.y < 1 && s.world.collision.depthAt(p.x, p.z) > 0, dt);

    // Nobody can be served from a seat; P (sit or stand) is offered when nothing else is.
    // Up on a bridge or a big road whatever stands below is out of reach.
    const above = p.y > LEVEL || !!this.scened;
    this.target = above || this.player.seat || this.player.riding || this.player.down ? null : s.interaction.find(p.x, p.z);
    this.stallTarget = this.askTarget = null;
    if (!above && !this.target && !this.player.seat && !this.player.riding && !this.player.down) {
      const range = CONFIG.player.interactRange;
      const visit = s.stops.payable(p.x, p.z, range);
      const car = visit ? null : s.areas.payable(p.x, p.z, range);
      if (visit) this.stallTarget = { v: visit.v, fee: s.stops.fee(visit), where: 'warung', pay: () => s.stops.pay(visit) };
      else if (car) this.stallTarget = { v: car.v, fee: s.areas.fee(car), where: 'parkiran', pay: () => s.areas.pay(car) };
      else this.askTarget = s.areas.askingNear(p.x, p.z, range);
    }
    this.food = !above && !this.player.down && !this.player.riding && !this.player.seat && !this.player.leanSpot && this.elapsed - this.boughtAt > 1.5 ? s.foodNear(p.x, p.z) : null;
    this.chore = this.player.down || this.scened ? null : this.findChore();
    this.guide(dt);
    s.update(dt, p, p, true, this.target?.kind === 'direct' ? this.target.bay : null);
    this.sitOnBike();
    this.flashlight.update(dt, this.player, this.scene.camera);
    if (this.eatNext && this.elapsed - this.boughtAt > 0.9) {
      this.eatNext = false;
      if (!this.player.eater.eating) this.eat();
    }
    this.smokes.update(dt);
    this.cigarette.update(dt, this.smokes, this.player.human, this.player.heading, s.tobacco);
    this.dazzle(dt);
    if (!this.player.riding) s.chat(dt, p);
    const on = s.ride.bike ?? s.cabs.cab;
    const focus = this.scened ? this.scened.scene.focus : p;
    this.cam.update(dt, this.scened ? SCENE_AT.set(focus.x, p.y, focus.z) : p, this.player.heading, on ? on.v : this.player.speed, s.world.collision, s.dynamic.near(p).filter((m) => m !== s.cabs.cab), this.player.riding, on && (this.player.inCab || s.cabs.cab) ? on.def.length - 1.5 : 0);
    this.player.human.group.visible = !this.cam.tooClose && !this.player.inCab;
    this.showDrive();
    this.scene.follow(p.x, p.z);

    if (this.onDuty) this.risk = Math.max(0, this.risk - CONFIG.risk.decayPerSecond * dt);
    for (const v of s.vehicles.vehicles) {
      if (!this.onDuty || v.status !== 'waiting' || this.announced.has(v)) continue;
      this.announced.add(v);
      this.audio.arrival();
      this.remark(v, ASK);
    }
    // The cab the attendant called has pulled up.
    if (this.asking && (this.asking.stop?.parked || !this.asking.fare)) {
      if (this.asking.fare && !s.cabs.cab) this.remark(this.asking, isLine(this.asking.def) ? LINE.go : CAB.ask);
      this.asking = null;
    }
    this.hoot(dt);
    this.audio.update(dt, { x: p.x, z: p.z, rightX: this.cam.right.x, rightZ: this.cam.right.z }, [...s.dynamic.movers, ...s.dynamic.high]);

    if (s.ride.bike) this.hud.showPrompt(tr(s.ride.atHome ? 'Balikin ke tempatnya' : this.player.inCab ? 'Keluar' : 'Turun'), false, false, 'P');
    else if (s.cabs.cab && !s.cabs.line) this.hud.showPrompt(tr('Turun di sini'), false, false, 'P');
    else if (s.cabs.cab) this.hud.hidePrompt(); // in an angkot the driver says where
    else if (this.target) this.hud.showPrompt(this.target.label, this.target.canCycle, this.target.kind === 'guide');
    else if (this.askTarget) this.hud.showPrompt(tr('Suruh {x} parkir', { x: tr(this.askTarget.v.def.label) }), false, false);
    else if (this.stallTarget) this.hud.showPrompt(tr('Tagih {x}', { x: formatRupiah(this.stallTarget.fee) }), false, false);
    else if (this.player.seat || this.player.leanSpot) this.hud.showPrompt(tr(this.player.seat ? 'Berdiri' : 'Berhenti bersandar'), false, false, 'P');
    else if (this.chore?.kind === 'door') this.hud.showPrompt(this.chore.label, false, false, 'P');
    else if (this.food?.shelf) this.hud.showPrompt(tr('Belanja di {x}', { x: tr(this.food.shelf) }), false, false, 'P');
    else if (this.food) this.hud.showPrompt(tr('Beli {x} seharga {p}', { x: tr(this.food.name), p: formatRupiah(this.food.price) }), false, false, 'P');
    else if (this.chore) this.hud.showPrompt(this.chore.label, false, false, 'P');
    else this.hud.hidePrompt();
    this.updateBorder();
    const tank = s.ride.bike && this.pumpNear && (this.fuelling || s.ride.bike.fuel < 0.99) ? s.ride.bike.fuel : null;
    this.hud.showFuel(tank === null ? null : this.fuelling ? tr('Stop isi bensin ({n}%)', { n: Math.floor(tank * 100) }) : this.fuelPaid ? tr('Isi bensin') : tr('Isi bensin: {p}', { p: formatRupiah(fuelPrice(s.ride.bike!.def)) }));
    this.touch?.update(this.flashlight.on);
    this.hud.placeCallout(p, this.scene.camera);
    this.followPin();
    this.updateRemarks(dt);
    this.hud.bubbles([...s.people.vendors, ...this.remarks, ...s.sellerBubbles], this.scene.camera, p);
    this.hud.mapNote(s.streamNote);
    this.drawMap(dt);
    this.syncHud();
    if (this.overIn > 0) {
      this.overIn -= dt;
      if (this.overIn <= 0) this.gameOver();
    } else if (this.onDuty && (this.raided || this.time.isOver)) this.endSession();
  }

  /** The only time drivers sound the horn: stuck for `hornAfter` seconds, and again after as long. Never two at once. */
  private hoot(dt: number): void {
    this.hornCooldown -= dt;
    const p = this.player.position;
    for (const m of this.session!.dynamic.near(p)) {
      if (m.blockedFor < CONFIG.hornAfter || this.session!.understands(m)) {
        this.hooted.delete(m);
        m.honks = 0;
        continue;
      }
      if (this.hornCooldown > 0 || m.parkedLike || m.ridden || m.borrowed || m.blockedFor - (this.hooted.get(m) ?? 0) < CONFIG.hornAfter) continue;
      // Not stuck: waiting for the attendant, or at the end of its road.
      if ((m as Partial<Vehicle>).needsAction?.() || (m as Partial<TrafficVehicle>).done || (m as Partial<TrafficVehicle>).queueing) continue;
      if (Math.hypot(m.axle.x - p.x, m.axle.z - p.z) > 70) continue;
      this.hooted.set(m, m.blockedFor);
      this.hornCooldown = 1.5;
      this.audio.horn(m.axle.x, m.axle.z, m.def);
      // Fed up: words for whoever is in the way, and round them (Mover.goRound).
      if (++m.honks >= CONFIG.fedUpAfter) this.remark(m, FED_UP);
    }
  }

  /** Whoever the flashlight is pointed at complains. */
  private dazzle(dt: number): void {
    const s = this.session!;
    const { shine } = this.flashlight;
    const all = shine ? s.dazzled() : [];
    const r = this.dazzled.update(dt, shine, all, s.world.collision);
    if (!r) return;
    all.find((t) => t.who === r.hit.who)!.complain(r.line, this.player.position);
  }

  /** The round map: streets, the lot, cars that need the attendant, open food stalls. */
  private drawMap(dt: number): void {
    this.miniMap.update({
      ...this.mapState(false),
      forward: this.cam.forward,
      right: this.cam.right,
      reach: this.player.riding ? 105 : 70, // riding: see further ahead
    }, dt);
  }

  /** What the maps show now; `all` also takes in parking areas far away. */
  private mapState(all: boolean): MapState {
    const s = this.session!;
    const blips: Blip[] = s.world.openStalls.map((f) => ({ x: f.x, z: f.z, kind: 'food' }));
    for (const v of [...s.stops.unpaid, ...s.areas.unpaid]) blips.push({ ...flat(v.v.position), kind: 'pay' });
    for (const c of s.areas.asking) blips.push({ ...flat(c.v.position), kind: 'direct' });
    if (this.onDuty) for (const v of s.vehicles.vehicles) {
      const kind = v.needsAction();
      if (kind) blips.push({ ...flat(v.position), kind, far: true });
    }
    const { frame, lot } = s.data;
    const [o, n] = [frame.toLot({ x: 0, z: 0 }), frame.toLot({ x: 0, z: -1 })];
    return {
      at: flat(this.player.position), heading: this.player.heading, north: { x: n.x - o.x, z: n.z - o.z },
      maps: s.world.maps, lot, blips, parking: s.parkingSigns(all), official: s.officialParking, fuel: [...s.world.fuel, ...(all ? this.pumpsAfar(s) : [])],
      pin: this.pin, pinFar: () => this.way.far(this.player.position, s.world.maps, this.byCar), borders: this.edge ? [...s.borders, this.edge] : s.borders, ...(all ? { sheets: (at: P2, reach: number, fresh: () => void) => s.sheetsBy(at, reach, fresh) } : {}),
    };
  }

  /** Where every filling station and roadside pump of Jakarta is, in this session's metres. */
  private allPumps = new WeakMap<WorldSession, P2[]>();
  /** Those that are not loaded yet; the loaded ones are known as they really stand. */
  private pumpsAfar(s: WorldSession): P2[] {
    let all = this.allPumps.get(s);
    const { frame } = s.data;
    if (!all) this.allPumps.set(s, (all = [...FUEL_STATIONS.map(([la, lo]) => frame.toLot(frame.proj.toLocal(la, lo))), ...MINI_FUEL.map((m) => placeMini(m, frame))]));
    const near = s.world.fuel;
    return all.filter((q) => !near.some((n) => Math.hypot(n.x - q.x, n.z - q.z) < 45));
  }

  /** The spot chosen on the big map, until the attendant gets there. */
  private pin: P2 | null = null;
  /** The way there along the streets, for its length. */
  /** Distances keep to one-way streets at the wheel, as in any map app. */
  private get byCar(): boolean {
    const m = this.session?.ride.bike;
    return this.session?.cabs.cab ? true : !!m && !m.def.pedal;
  }
  private way = new Way((at) => this.session!.streetsBy(at), () => {
    this.bigMap.redraw();
    this.rideMap.redraw();
    this.showRide();
  });
  private aim(pin: P2 | null): void {
    this.pin = pin;
    void this.way.to(pin);
  }
  private atPin(pin: P2, p: P2): boolean {
    const d = Math.hypot(pin.x - p.x, pin.z - p.z);
    if (d < 10 || d > 200) return d < 10;
    // In the middle of a building: at its walls is there.
    const b = this.session!.world.maps.flatMap((m) => m.buildings).find((o) => pointInPolygon(pin, o.ring));
    return !!b && b.ring.some((a, i) => { const e = b.ring[(i + 1) % b.ring.length], q = closestOnSegment(p.x, p.z, a.x, a.z, e.x, e.z); return Math.hypot(q.x - p.x, q.z - p.z) < 6; });
  }
  private followPin(): void {
    const p = this.player.position;
    if (this.pin && !this.session!.cabs.cab && this.atPin(this.pin, p)) {
      this.aim(null);
      this.hud.notify(tr('Kamu sampai di tujuan.'), 'good');
    }
    this.hud.showGoal(this.pin, this.scene.camera, this.pin ? this.way.far(p, this.session!.world.maps, this.byCar) : 0);
  }

  /** A driver says one of `lines`, in a bubble over their head. */
  private remark(v: Mover, lines: readonly string[]): void {
    if (this.remarks.some((r) => r.vehicle === v)) return;
    const shout = lines[Math.floor(Math.random() * lines.length)];
    const label = v.def.driver ?? (v.def.type === 'motorcycle' ? 'Pengendara motor' : 'Pengemudi mobil');
    const r = { vehicle: v, x: v.axle.x, z: v.axle.z, vendor: { shout, shoutLeft: 3.2, type: { label } } };
    this.remarks.push(r);
    this.session!.onSpeak?.(r, this.session!.voiceOf(v), r.vendor);
  }

  /** Keep remark bubbles over the person who said them, until they fade. */
  private updateRemarks(dt: number): void {
    const s = this.session!;
    for (const r of this.remarks) {
      r.vendor.shoutLeft -= dt;
      const c = s.people.customers.get(r.vehicle as Vehicle);
      const at = c && c.person.visible && (c.person.x || c.person.z) ? c.person : r.vehicle.axle;
      r.x = at.x;
      r.z = at.z;
    }
    if (this.remarks.some((r) => r.vendor.shoutLeft <= 0)) this.remarks = this.remarks.filter((r) => r.vendor.shoutLeft > 0);
  }

  /** On duty within reach of the lot; walking off leaves it as free parking. */
  private updateDuty(silent = false): void {
    const lot = this.session!.data.lot;
    const p = this.player.position;
    const m = 7; // metres past the lot's edges before it counts as left
    const near = Math.abs(p.x) < lot.width / 2 + m && p.z > -lot.depth - m && p.z < lot.roadZ + m;
    this.atPost = near ? null : this.session!.areas.postAt(p, CONFIG.posts.reach);
    this.hud.setPost(!!this.atPost);
    if (near === this.onDuty && !silent) return;
    this.onDuty = near;
    this.session!.vehicles.attended = near;
    this.hud.setDuty(near);
    if (!silent) this.hud.notifyDuty(tr(near ? 'Balik jaga parkir.' : 'Lahan ditinggal: jadi parkir gratis.'), near ? 'good' : 'warn');
  }

  private syncHud(): void {
    const s = this.session!;
    this.hud.update({
      revenue: this.economy.revenue,
      target: this.shiftTarget,
      targetStage: this.targetStage,
      targetCount: this.targets.length,
      completedTransactions: this.economy.completedTransactions,
      cars: this.atPost?.car ?? s.parking.capacity('car'),
      motorcycles: this.atPost?.motorcycle ?? s.parking.capacity('motorcycle'),
      incoming: this.atPost?.incoming ?? s.vehicles.incoming,
      incidents: this.incidents,
      reputation: this.reputation,
      risk: this.risk,
      blood: this.blood,
      bloodMost: CONFIG.knock.lives,
      stamina: this.stamina.left,
      smokes: this.smokes.sticks,
      snacks: this.snacks.length,
      eating: this.player.eater.eating,
      timeRemaining: this.time.timeRemaining,
      clockMinutes: this.time.clockMinutes,
      dayLabel: this.time.dayLabel,
      duration: this.time.duration,
      raided: this.raided,
    });
  }
}
