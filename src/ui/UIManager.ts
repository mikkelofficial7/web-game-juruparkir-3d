// Screens, menus, location choice, settings and the session summary.

import type { Celebration } from '../geo/HolidayClient';
import { install, installWay, watchInstall } from '../app/AppShell';
import { TOUCH } from '../app/device';
import { titleDone } from './LoadingTitle';
import { label, language, loadingText, onLanguage, setLanguage, t, type Lang } from '../i18n';
import { LOCATIONS } from '../geo/GeoConfig';
import { CITIES } from '../geo/Cities';
import { cityMap } from './CityMap';
import { outfitPager, type Pager } from './OutfitPager';
import { exportSave } from './ExportSave';
import { CheatDialog } from './CheatDialog';
import { ShopDialog } from './ShopDialog';
import { type Choice, WardrobeDialog } from './WardrobeDialog';
import { RideDialog, type RideWay } from './RideDialog';
import type { Spots } from './BigMap';
import type { P2 } from '../geo/geometry2d';
import type { Basket } from '../game/ShopGoods';
import { megabytes, savedCities } from '../geo/CityPack';
import type { Boutique, GeoLocation } from '../geo/types';
import { MAX_NAME_LENGTH, MIN_NAME_LENGTH, SHIFT_MINUTES, type CharacterData, type Dressed, type Outfit, VESTS } from '../game/Character';
import { SaveManager, type StoredSummary } from '../game/SaveManager';
import { ABOUT, GRAPHICS, recommend } from '../game/Graphics';
import { LIGHT } from '../game/Light';
import type { Quality, Settings, SummaryData } from '../game/types';
import { formatRupiah } from '../game/utils';

export interface UICallbacks {
  /** Mulai Jaga: open a shift from the menu. */
  onBegin: () => void;
  /** Lanjut Main, in the popup Muat Game: go on with the saved casual game. */
  onContinue: () => void;
  /** Mulai Main, confirmed while a casual game is saved: that game goes. */
  onForget: () => void;
  /** A file with a saved game was picked. */
  onUpload: (f: File) => void;
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onRefresh: () => void;
  /** Peta opened: draw it. */
  onMap: () => void;
  onMenu: () => void;
  onRetry: () => void;
  onSettingsChange: (s: Settings) => void;
  onLocation: (l: GeoLocation) => void;
  onCharacter: (c: CharacterData) => void;
  onClick: () => void;
}

type ScreenName = 'menu' | 'pause' | 'summary' | 'gameover' | 'loading' | 'error' | null;

export class UIManager {
  private $ = (id: string) => document.getElementById(id)!;
  private settings: Settings;
  private character: CharacterData;

  private screens = {
    menu: this.$('screen-menu'),
    pause: this.$('screen-pause'),
    summary: this.$('screen-summary'),
    gameover: this.$('screen-gameover'),
    loading: this.$('screen-loading'),
    error: this.$('screen-error'),
  };

  constructor(private cb: UICallbacks) {
    this.settings = SaveManager.loadSettings();
    this.character = SaveManager.loadCharacter();
    this.wireLanguage();
    this.wireButtons();
    this.wireSettings();
    this.wireLocations();
    this.wireCharacter();
    this.wireOutsideClose();
    this.wirePauseKeys();
    this.applyReducedMotion();
  }

  getSettings(): Settings {
    return this.settings;
  }

  /** A celebration today: its animation on the cover. */
  setCover(day: Celebration | null): void {
    if (day || !this.$('menu-festive').hidden) void import('./CoverArt').then((m) => m.dressCover(this.$('menu-festive'), day, this.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches));
  }

  /** ID/EN on the cover. */
  private wireLanguage(): void {
    const all = this.$('menu-lang').querySelectorAll<HTMLButtonElement>('button');
    for (const b of all) b.addEventListener('click', () => setLanguage(b.value as Lang));
    onLanguage(() => {
      for (const b of all) b.setAttribute('aria-pressed', String(b.value === language()));
      (this.$('link-about') as HTMLAnchorElement).href = `./about-game?lang=${language()}`;
      (this.$('menu-help') as HTMLAnchorElement).href = `./about-game?lang=${language()}#faq-${language()}`;
    });
  }

  private wireButtons(): void {
    const on = (id: string, f: () => void) => this.$(id).addEventListener('click', f);
    const startNew = () => {
      if (this.placed) this.openCharacter();
      else {
        // The map loads once a place is picked; then straight on to the character.
        this.startNext = true;
        this.openCities();
      }
    };
    on('btn-start', () => {
      if (!SaveManager.loadCasual()) return startNew();
      this.confirm('Mulai main dari awal?', 'Mulai Baru', () => {
        this.cb.onForget();
        startNew();
      }, 'Game terakhir yang tersimpan bakal dihapus.');
    });
    on('btn-load', () => {
      this.showSave();
      this.openModal('modal-saves');
      if (!TOUCH) this.$(SaveManager.loadCasual() ? 'btn-continue' : 'btn-upload').focus();
    });
    on('btn-forget', () => this.confirm('Hapus data tersimpan?', 'Hapus', () => {
      this.cb.onForget();
      this.showSave();
    }, 'Game yang tersimpan bakal hilang dan nggak bisa dibalikin.'));
    on('btn-saves-close', () => this.closeModal('modal-saves'));
    on('btn-continue', () => {
      this.closeModal('modal-saves');
      this.cb.onContinue();
    });
    const file = this.$('file-upload') as HTMLInputElement;
    if (TOUCH) file.removeAttribute('accept'); // phones may grey out files of a kind they do not know
    on('btn-upload', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files?.[0];
      file.value = ''; // the same file can be picked again
      if (f) this.cb.onUpload(f);
    });
    let told = 0;
    on('btn-export', () => void exportSave().then((done) => {
      if (!done) return;
      const text = this.$('btn-export-label');
      label(text, () => t('Tersimpan'));
      clearTimeout(told);
      told = window.setTimeout(() => label(text, () => t('Ekspor data')), 2500);
    }));
    this.openCharacter = () => {
      const name = this.$('char-name') as HTMLInputElement;
      this.$('char-count').textContent = `${name.value.length}/${MAX_NAME_LENGTH}`;
      name.dispatchEvent(new Event('input'));
      this.$('char-name-error').hidden = true;
      this.openModal('modal-character');
      if (!TOUCH) name.focus(); // would bring up the on-screen keyboard over the popup
    };
    on('btn-resume', () => this.cb.onResume());
    on('btn-pause-close', () => this.cb.onResume());
    // Both ask first: leaving a timed shift, or starting over, loses what was collected. A casual game is kept.
    on('btn-restart', () => this.confirm('Main ulang dari awal?', 'Main Ulang', () => this.cb.onRestart()));
    on('btn-refresh', () => this.cb.onRefresh());
    on('btn-quit', () => this.confirm('Balik ke menu?', 'Ke Menu', () => this.cb.onMenu(), SaveManager.loadCasual() ? 'Data otomatis ke simpan' : undefined));
    on('btn-confirm-no', () => this.closeModal('modal-confirm'));
    on('btn-confirm-x', () => this.closeModal('modal-confirm'));
    on('btn-character-x', () => this.closeModal('modal-character'));
    on('btn-confirm-yes', () => {
      this.closeModal('modal-confirm');
      this.confirmed();
    });
    on('btn-over-again', () => this.cb.onRestart());
    on('btn-over-menu', () => this.cb.onMenu());
    on('btn-again', () => this.cb.onStart());
    on('btn-menu', () => this.cb.onMenu());
    on('btn-retry', () => this.cb.onRetry());
    document.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) this.cb.onClick();
    });

    this.$('btn-settings').addEventListener('click', () => this.openModal('modal-settings'));
    this.$('btn-settings-2').addEventListener('click', () => this.openModal('modal-settings'));
    this.$('btn-settings-close').addEventListener('click', () => this.closeModal('modal-settings'));
    this.$('btn-keys').addEventListener('click', () => this.openModal('modal-keys'));
    this.$('btn-keys-2').addEventListener('click', () => this.openModal('modal-keys'));
    this.$('btn-keys-close').addEventListener('click', () => this.closeModal('modal-keys'));
    this.$('btn-map').addEventListener('click', () => {
      this.openModal('modal-map');
      this.cb.onMap();
    });
    this.$('btn-map-close').addEventListener('click', () => this.closeModal('modal-map'));
    this.$('btn-credits').addEventListener('click', () => this.openModal('modal-credits'));
    this.$('btn-credits-close').addEventListener('click', () => this.closeModal('modal-credits'));
    this.$('btn-install').addEventListener('click', () => {
      if (installWay() === 'steps') this.openModal('modal-install');
      else void install();
    });
    this.$('btn-install-close').addEventListener('click', () => this.closeModal('modal-install'));
    watchInstall(() => {
      this.$('btn-install').classList.toggle('hidden', !installWay());
    });
  }

  private wireSettings(): void {
    const vol = this.$('set-volume') as HTMLInputElement;
    const sens = this.$('set-sens') as HTMLInputElement;
    const inv = this.$('set-invert') as HTMLInputElement;
    const red = this.$('set-reduced') as HTMLInputElement;
    const qual = [...this.$('set-quality').querySelectorAll('input')];

    vol.value = String(this.settings.volume);
    sens.value = String(this.settings.sensitivity);
    inv.checked = this.settings.invertY;
    red.checked = this.settings.reducedMotion;
    for (const q of qual) q.checked = q.value === this.settings.quality;

    const commit = () => {
      this.settings = {
        volume: Number(vol.value),
        sensitivity: Number(sens.value),
        invertY: inv.checked,
        reducedMotion: red.checked,
        quality: (qual.find((q) => q.checked)?.value ?? this.settings.quality) as Quality,
      };
      SaveManager.saveSettings(this.settings);
      this.applyReducedMotion();
      this.cb.onSettingsChange(this.settings);
      this.describeQuality();
    };
    for (const el of [vol, sens, inv, red, ...qual]) el.addEventListener('input', commit);
    onLanguage(() => this.describeQuality());
  }

  /** The renderer has looked at the device: mark the preset that suits it, and start a weak one on Low. */
  hardwareKnown(): void {
    if (!SaveManager.hasSettings() && recommend(GRAPHICS.hardware!) === 'low') {
      this.settings.quality = 'low';
      for (const i of this.$('set-quality').querySelectorAll('input')) i.checked = i.value === 'low';
    }
    this.describeQuality();
  }

  /** What the chosen graphics preset gives and costs, and which one suits this device. */
  describeQuality(): void {
    const q = this.settings.quality, a = ABOUT[q];
    this.$('quality-aim').textContent = `${t(a.aim)}.`;
    this.$('quality-device').textContent = t('Cocok untuk {x}.', { x: t(a.device) });
    for (const k of ['picture', 'load', 'power'] as const) {
      const el = this.$(`quality-${k}`);
      el.setAttribute('aria-label', `${a[k]}/4`);
      el.replaceChildren(...[1, 2, 3, 4].map((n) => {
        const bar = document.createElement('i');
        bar.className = n <= a[k] ? 'on' : '';
        return bar;
      }));
    }
    this.$('quality-reopen').hidden = !LIGHT.reopen(q);
    const best = GRAPHICS.hardware && recommend(GRAPHICS.hardware);
    for (const i of this.$('set-quality').querySelectorAll('input')) i.parentElement!.querySelector('em')!.hidden = i.value !== best;
  }

  // --- Locations: a plain text list, no map ------------------------------

  /** A location has been loaded and is on screen. */
  private placed = false;
  /** The player pressed start before choosing a place. */
  private startNext = false;
  private openCharacter: () => void = () => {};

  /** Back on the menu with a map loaded: carry on with what the player was doing. */
  ready(): void {
    const go = this.startNext;
    this.startNext = false;
    // Not over a popup the player opened in the meantime.
    if (go && !document.querySelector('.modal:not(.hidden)')) this.openCharacter();
  }

  /** A location is loading behind the menu: a progress bar above the buttons, the rest stays usable. */
  setBusy(part: number | null): void {
    const bar = this.$('menu-load');
    bar.classList.toggle('hidden', part === null);
    if (part !== null) {
      bar.style.setProperty('--part', String(part));
      bar.setAttribute('aria-valuenow', String(Math.floor(part * 100)));
      bar.querySelector('span')!.textContent = loadingText(part);
    }
    for (const id of ['btn-start', 'btn-location', 'btn-load']) (this.$(id) as HTMLButtonElement).disabled = part !== null;
  }

  /** The popup Muat Game: the saved game with Lanjut Main, the export and its removal, or that there is none; the upload of one always. */
  showSave(): void {
    const g = SaveManager.savedGame();
    for (const id of ['saves-info', 'btn-continue', 'btn-export', 'btn-forget']) this.$(id).classList.toggle('hidden', !g);
    this.$('saves-none').classList.toggle('hidden', !!g);
    if (!g) return;
    this.$('save-name').textContent = g.name;
    this.$('save-place').textContent = `${t(CITIES[g.location.city].name)} (${t(g.location.label)})`;
    this.$('save-money').textContent = formatRupiah(g.revenue);
    this.$('save-when').textContent = new Date(g.savedAt).toLocaleString(language() === 'en' ? 'en-US' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  }

  /** The choice of city, with what is saved already. */
  private openCities(): void {
    this.openModal('modal-location');
    void savedCities().then((have) => {
      for (const l of LOCATIONS) {
        const note = this.$('loc-list').querySelector<HTMLElement>(`[data-city=${l.city}]`)!;
        label(note, () => `${t(l.label)} · ${have.has(l.city) ? t('tersimpan') : `${megabytes(l.city)} MB`}`);
      }
    });
  }

  private wireLocations(): void {
    // The new cities are marked as such for 15 days from 27 December 2026.
    cityMap(this.$('loc-list'), LOCATIONS, Date.now() < Date.parse('2027-01-11T00:00:00+07:00'), (l) => {
      this.closeModal('modal-location');
      this.cb.onLocation(l);
    });
    this.$('btn-location').addEventListener('click', () => {
      this.startNext = false;
      this.openCities();
    });
    this.$('btn-location-close').addEventListener('click', () => this.closeModal('modal-location'));
  }

  private outfits!: Pager<Outfit>;
  /** Fill in the start form for somebody else: the player of an uploaded game. */
  setCharacter!: (c: CharacterData) => void;

  private wireCharacter(): void {
    const name = this.$('char-name') as HTMLInputElement;
    const count = this.$('char-count');
    name.maxLength = MAX_NAME_LENGTH;
    name.value = '';
    count.textContent = `0/${MAX_NAME_LENGTH}`;
    const startBtn = this.$('btn-character-start') as HTMLButtonElement;
    const error = this.$('char-name-error');
    // No shift without a name of at least 3 letters (spaces do not count).
    const nameOk = () => name.value.trim().length >= MIN_NAME_LENGTH;
    name.addEventListener('input', () => {
      count.textContent = `${name.value.length}/${MAX_NAME_LENGTH}`;
      startBtn.disabled = !nameOk();
      if (nameOk()) error.hidden = true;
    });
    startBtn.disabled = !nameOk();

    // Shift length: one choice of 5, 10, 15 or 30 minutes, or no timer.
    // Buttons on a computer, a dropdown beside the name on phones and tablets.
    const timer = this.$('char-timer');
    const drop = this.$('char-timer-drop');
    const timerText = (m: number) => (m ? t('{n} menit', { n: m }) : t('Tanpa batas/bermain santai'));
    const unfold = (on: boolean) => {
      timer.classList.toggle('open', on);
      drop.setAttribute('aria-expanded', String(on));
    };
    drop.addEventListener('click', () => unfold(!timer.classList.contains('open')));
    // A tap anywhere else, or Esc, folds the list again.
    document.addEventListener('pointerdown', (e) => {
      if (!(e.target as Element).closest('.char-long')) unfold(false);
    });
    this.$('modal-character').addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !timer.classList.contains('open')) return;
      e.stopPropagation();
      unfold(false);
      drop.focus();
    });
    const pickTimer = (m: number) => {
      this.character = { ...this.character, minutes: m };
      label(drop, () => timerText(m));
      for (const b of timer.querySelectorAll<HTMLButtonElement>('.timer-btn')) {
        const on = Number(b.dataset.minutes) === m;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-checked', String(on));
      }
    };
    timer.replaceChildren(...SHIFT_MINUTES.map((m) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'timer-btn';
      b.dataset.minutes = String(m);
      b.setAttribute('role', 'radio');
      label(b, () => timerText(m));
      b.addEventListener('click', () => {
        pickTimer(m);
        unfold(false);
      });
      return b;
    }));
    pickTimer(this.character.minutes);

    this.outfits = outfitPager(this.$('char-outfits'), (outfit, hat) => {
      this.character = { ...this.character, outfit, hat };
    }).offerHats();
    this.outfits.show(VESTS, this.character.outfit, this.character.hat);
    this.setCharacter = (c) => {
      this.character = c;
      name.value = c.name;
      pickTimer(c.minutes);
      this.outfits.show(VESTS, c.outfit, c.hat);
    };

    const start = () => {
      if (!nameOk()) {
        error.hidden = false;
        name.focus();
        return;
      }
      const c: CharacterData = {
        name: name.value.trim().slice(0, MAX_NAME_LENGTH),
        outfit: this.character.outfit,
        hat: this.character.hat,
        mix: null,
        hairStyle: SaveManager.loadCharacter().hairStyle, // it may have been cut since this screen was filled in
        hairColor: SaveManager.loadCharacter().hairColor,
        minutes: this.character.minutes,
      };
      SaveManager.saveCharacter(c);
      this.character = c;
      this.cb.onCharacter(c);
      this.closeModal('modal-character');
      this.cb.onBegin();
    };
    this.$('btn-character-cancel').addEventListener('click', () => this.closeModal('modal-character'));
    this.$('btn-character-start').addEventListener('click', start);
    name.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (!TOUCH) return start();
      // The on-screen keyboard covers the choices below: its Enter key only puts it away.
      e.preventDefault();
      name.blur();
    });
  }

  setLocation(l: GeoLocation, notice: string): void {
    this.placed = true;
    label(this.$('menu-place-name'), () => `${t(CITIES[l.city].name)} (${t(l.label)})`);
    label(this.$('btn-location'), () => t('Ganti wilayah'));
    const n = this.$('menu-notice');
    label(n, () => t(notice));
    n.classList.toggle('hidden', !notice);
  }

  setBest(r: StoredSummary): void {
    const b = this.$('menu-best');
    const x = (): string => formatRupiah(r.bestRevenue); // one from an older version has no category
    label(this.$('menu-best-text'), () => (r.category ? t('Rekor Diri Sendiri: {x} ({n} menit)', { x: x(), n: parseInt(r.category) }) : t('Rekor Diri Sendiri: {x}', { x: x() })));
    b.classList.toggle('hidden', !r.bestRevenue);
  }

  private applyReducedMotion(): void {
    document.body.classList.toggle('reduced-motion', this.settings.reducedMotion);
  }

  /**
   * A click beside a popup closes it. The press must start there too, so
   * selecting text or dragging a slider past the edge does not.
   */
  private wireOutsideClose(): void {
    for (const m of document.querySelectorAll<HTMLElement>('.modal')) {
      let outside = false;
      m.addEventListener('pointerdown', (e) => (outside = e.target === m));
      m.addEventListener('click', (e) => {
        if (outside && e.target === m) this.closeModal(m.id);
        outside = false;
      });
    }
  }

  /** Closes an open popup; false when there was none. */
  closeOpenModal(): boolean {
    const open = [...document.querySelectorAll('.modal:not(.hidden)')].pop(); // the question on top of a popup goes first
    if (open) this.closeModal(open.id);
    return !!open;
  }

  private confirmed: () => void = () => {};

  /** Ask before doing something that cannot be undone; Batal, Esc or a click outside leaves things as they are. */
  confirm(title: string, yes: string, then: () => void, text = 'Uang yang terkumpul di jaga kali ini bakal hilang.'): void {
    this.$('confirm-title').textContent = t(title);
    this.$('confirm-text').textContent = t(text);
    this.$('btn-confirm-yes').textContent = t(yes);
    this.confirmed = then;
    this.openModal('modal-confirm');
    this.$('btn-confirm-no').focus(); // so Enter does not throw the shift away
  }

  /** There is only a map to look at while a shift is on. */
  setMapReady(on: boolean): void {
    (this.$('btn-map') as HTMLButtonElement).disabled = !on;
  }

  private shop = new ShopDialog(() => this.closeModal('modal-shop'));
  /** The goods of a shop to choose from; `done` gets the basket to pay for, or null. */
  openShop(title: string, money: number, done: (b: Basket | null) => void): void {
    this.openModal('modal-shop');
    this.shop.open(title, money, done);
  }

  private wardrobe = new WardrobeDialog(() => this.closeModal('modal-wardrobe'));
  /** Other clothes, or in a shoe shop shoes, at a barber's a haircut, to buy and put on, or to put on again when among those they have; `done` gets what was chosen, or null. */
  openWardrobe(shop: Boutique, me: Dressed, has: readonly string[], money: number, done: (choice: Choice | null) => void): void {
    this.openModal('modal-wardrobe');
    this.wardrobe.open(shop, me, has, money, done);
  }

  private cheat = new CheatDialog(() => this.closeModal('modal-cheat'));
  /** A cheat code to type; `use` tells whether it is a real one, `done` is called once the popup is gone. */
  openCheat(use: (code: string) => boolean, done: () => void): void {
    this.openModal('modal-cheat');
    this.cheat.open(use, done);
  }

  private rideBox = new RideDialog(() => this.closeModal('modal-ride'));
  /** Where a taxi or bajaj should go, on a small map; `done` tells whether to set off. */
  openRide(cab: string, done: (go: boolean) => void): void {
    this.openModal('modal-ride');
    this.rideBox.open(cab, done);
  }
  showRide(pinned: boolean, way: RideWay): void {
    this.rideBox.show(pinned, way);
  }
  /** Buttons to go straight to the nearest building of a kind in view on the ride map. */
  rideSpots(spots: Spots, pin: P2 | null, from: P2, pick: (p: P2) => void): void {
    this.rideBox.keep(spots);
    this.rideBox.spots(spots, pin, from, pick);
  }

  private openModal(id: string): void {
    this.$(id).classList.remove('hidden');
  }
  private closeModal(id: string): void {
    this.$(id).classList.add('hidden');
    if (id === 'modal-shop') this.shop.closed();
    if (id === 'modal-wardrobe') this.wardrobe.closed();
    if (id === 'modal-ride') this.rideBox.closed();
    if (id === 'modal-cheat') this.cheat.closed();
  }

  /** The black screen before a shift: resolves when the bar is full, then fades off the street. */
  opening(ms: number): Promise<void> {
    const el = this.$('screen-opening');
    const fill = this.$('opening-fill');
    this.$('opening-place').textContent = this.$('menu-place-name').textContent;
    el.classList.remove('hidden', 'leaving');
    const t0 = performance.now();
    return new Promise((resolve) => {
      // A timer, not animation frames: it also ends in a tab left in the background.
      const tick = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        fill.style.transform = `scaleX(${k})`;
        this.$('opening-text').textContent = loadingText(k);
        el.setAttribute('aria-valuenow', String(Math.round(k * 100)));
        if (k < 1) return;
        clearInterval(tick);
        resolve();
        requestAnimationFrame(() => el.classList.add('leaving'));
        setTimeout(() => el.classList.add('hidden'), 400);
      }, 33);
    });
  }

  /** The letters shown on Jeda's buttons, and the arrows to move between them. */
  private wirePauseKeys(): void {
    const keys: Record<string, string> = { KeyM: 'btn-map', KeyC: 'btn-keys-2', KeyS: 'btn-settings-2', KeyF: 'btn-refresh', KeyR: 'btn-restart', KeyQ: 'btn-quit' };
    document.addEventListener('keydown', (e) => {
      if (this.screens.pause.classList.contains('hidden') || document.querySelector('.modal:not(.hidden)')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const step = e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 0;
      if (step) {
        e.preventDefault();
        const all = [...this.screens.pause.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.disabled && b.offsetParent);
        const at = all.indexOf(document.activeElement as HTMLButtonElement);
        all[at < 0 ? 0 : (at + step + all.length) % all.length]?.focus();
        return;
      }
      const b = keys[e.code] && (this.$(keys[e.code]) as HTMLButtonElement);
      if (!b || e.repeat || b.disabled || !b.offsetParent) return;
      e.preventDefault();
      b.click();
    });
  }

  /** Jeda's header and overview, as they stand now; over the menu there is no shift to tell about. */
  private fillPause(fromMenu: boolean): void {
    this.screens.pause.classList.toggle('from-menu', fromMenu);
    const text = (id: string) => this.$(id).textContent ?? '';
    const free = (kind: string) => `${text(`${kind}-free`)}/${text(`${kind}-used`).split('/')[1] ?? '0'}`;
    const off = this.$('hud').classList.contains('off-duty');
    this.$('pause-place').textContent = this.$('pause-weather').dataset.place || text('menu-place-name');
    this.$('pause-time').textContent = new Date().toLocaleTimeString(language() === 'en' ? 'en-US' : 'id-ID', { hour: '2-digit', minute: '2-digit' });
    this.$('pause-money').textContent = text('hud-revenue');
    this.$('pause-cars').textContent = free('car');
    this.$('pause-motos').textContent = free('moto');
    this.$('pause-rep').textContent = off ? '–' : text('rep-val');
    this.$('pause-risk').textContent = off ? '–' : text('risk-val');
    for (const id of ['btn-refresh', 'btn-restart']) (this.$(id) as HTMLButtonElement).disabled = fromMenu;
  }

  /** Refresh at work, with how far it is on its button; only the way to the menu stays open. Null when it is over. */
  setRefreshing(part: number | null): void {
    const b = this.$('btn-refresh'), busy = part !== null;
    b.classList.toggle('busy', busy);
    b.setAttribute('aria-busy', String(busy));
    b.querySelector('span')!.textContent = busy ? loadingText(part) : t('Refresh');
    for (const id of ['btn-resume', 'btn-pause-close', 'btn-map', 'btn-keys-2', 'btn-settings-2', 'btn-refresh', 'btn-restart']) (this.$(id) as HTMLButtonElement).disabled = busy;
  }

  showScreen(name: ScreenName): void {
    if (name === 'pause') this.fillPause(!this.screens.menu.classList.contains('hidden'));
    const { loading } = this.screens, held = name !== 'loading' && name !== 'error' && !loading.classList.contains('hidden');
    for (const [key, el] of Object.entries(this.screens)) {
      if (el !== loading || !held) el.classList.toggle('hidden', key !== name);
    }
    this.showing = name;
    if (name === 'loading') this.finished = false;
    // It lies over everything else until the title is done.
    if (held) void this.scratched().then(() => this.showing !== 'loading' && loading.classList.add('hidden'));
    if (name === 'pause' && !TOUCH) this.$('btn-resume').focus(); // Enter resumes
  }

  private showing: ScreenName = 'loading';

  /** The sound and the title on the loading screen come to their end (LoadingTitle.ts), then it shows 100%. */
  async scratched(): Promise<void> {
    if (this.screens.loading.classList.contains('hidden') || this.finished) return;
    const moving = await titleDone();
    this.finished = true;
    this.setLoading(loadingText(1));
    if (moving) await new Promise((done) => setTimeout(done, 300)); // long enough to be read
  }
  /** That has been done for the loading screen shown now. */
  private finished = false;

  setLoading(text: string): void {
    this.$('loading-text').textContent = text;
  }

  showError(message: string): void {
    this.$('error-text').textContent = message;
    this.showScreen('error');
  }

  showGameOver(why: string): void {
    this.$('gameover-text').textContent = why;
    this.showScreen('gameover');
    if (!TOUCH) this.$('btn-over-again').focus(); // Enter starts again
  }

  showSummary(s: SummaryData): void {
    this.$('summary-title').textContent = s.title;
    this.$('summary-rating').textContent =
      '★'.repeat(s.rating) + '☆'.repeat(3 - s.rating);

    const rows: Array<[string, string, boolean]> = [
      ['Uang masuk', formatRupiah(s.revenue), false],
      ['Yang bayar', String(s.transactions), false],
      ['Mobil / motor', `${s.cars} / ${s.motorcycles}`, false],
      ['Kesalahan', String(s.incidents), s.incidents > 0],
      ['Nama baik', Math.round(s.reputation) + '%', false],
      ['Target', s.targetCount > 0 ? t('{a}/{b} tercapai ({x})', { a: s.targetStage, b: s.targetCount, x: formatRupiah(s.target) }) : t('Tanpa target'), false],
    ];
    const container = this.$('summary-rows');
    container.innerHTML = '';
    for (const [k, v, neg] of rows) {
      const row = document.createElement('div');
      row.className = 'result-row' + (neg ? ' negative' : '');
      row.innerHTML = `<span>${t(k)}</span><strong>${v}</strong>`;
      container.appendChild(row);
    }

    const bonusEl = this.$('summary-bonus');
    if (s.bonus > 0) {
      bonusEl.textContent = 'Bonus: +' + formatRupiah(s.bonus);
      bonusEl.classList.remove('hidden');
    } else {
      bonusEl.classList.add('hidden');
    }

    this.showScreen('summary');
  }
}
