// Screens, menus, location choice, settings and the session summary.

import type { Celebration } from '../geo/HolidayClient';
import { install, installWay, watchInstall } from '../app/AppShell';
import { TOUCH } from '../app/device';
import { label, language, onLanguage, setLanguage, t, type Lang } from '../i18n';
import { LOCATIONS } from '../geo/GeoConfig';
import type { GeoLocation } from '../geo/types';
import { ATTRIBUTE_LABELS, MAX_NAME_LENGTH, MIN_NAME_LENGTH, OUTFIT_GROUPS, OUTFITS, SHIFT_MINUTES, outfitById, type CharacterData } from '../game/Character';
import { SaveManager } from '../game/SaveManager';
import { ABOUT, GRAPHICS, recommend } from '../game/Graphics';
import { LIGHT } from '../game/Light';
import type { Quality, Settings } from '../game/types';
import { formatRupiah } from '../game/utils';
import { loadModel } from '../world/Cast';

export interface SummaryData {
  title: string;
  rating: number; // 0..3
  revenue: number;
  transactions: number;
  cars: number;
  motorcycles: number;
  incidents: number;
  reputation: number;
  target: number;
  targetStage: number;
  targetCount: number;
  bonus: number;
}

export interface UICallbacks {
  /** Mulai Jaga: open a shift from the menu. */
  onBegin: () => void;
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  /** Peta opened: draw it. */
  onMap: () => void;
  onMenu: () => void;
  onRetry: () => void;
  onSettingsChange: (s: Settings) => void;
  onLocation: (l: GeoLocation) => void;
  onCharacter: (c: CharacterData) => void;
  onClick: () => void;
}

type ScreenName = 'menu' | 'pause' | 'summary' | 'loading' | 'error' | null;

export class UIManager {
  private $ = (id: string) => document.getElementById(id)!;
  private settings: Settings;
  private character: CharacterData;

  private screens = {
    menu: this.$('screen-menu'),
    pause: this.$('screen-pause'),
    summary: this.$('screen-summary'),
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
    });
  }

  private wireButtons(): void {
    const on = (id: string, f: () => void) => this.$(id).addEventListener('click', f);
    on('btn-start', () => {
      if (this.placed) this.openCharacter();
      else {
        // The map loads once a place is picked; then straight on to the character.
        this.startNext = true;
        this.openModal('modal-location');
      }
    });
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
    // Leaving a running shift loses it, so both ask first.
    on('btn-restart', () => this.confirm('Main ulang dari awal?', 'Main Ulang', () => this.cb.onRestart()));
    on('btn-quit', () => this.confirm('Balik ke menu?', 'Ke Menu', () => this.cb.onMenu()));
    on('btn-confirm-no', () => this.closeModal('modal-confirm'));
    on('btn-confirm-x', () => this.closeModal('modal-confirm'));
    on('btn-character-x', () => this.closeModal('modal-character'));
    on('btn-confirm-yes', () => {
      this.closeModal('modal-confirm');
      this.confirmed();
    });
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
    const installNow = () => {
      if (installWay() === 'steps') this.openModal('modal-install');
      else void install();
    };
    this.$('btn-install').addEventListener('click', installNow);
    this.$('btn-install-info').addEventListener('click', () => this.openModal('modal-install-info'));
    this.$('btn-install-info-close').addEventListener('click', () => this.closeModal('modal-install-info'));
    this.$('btn-install-now').addEventListener('click', () => {
      this.closeModal('modal-install-info');
      installNow();
    });
    this.$('btn-install-close').addEventListener('click', () => this.closeModal('modal-install'));
    watchInstall(() => {
      for (const id of ['btn-install', 'btn-install-info']) this.$(id).classList.toggle('hidden', !installWay());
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

  /** A location is loading behind the menu: progress on the start button, the rest stays usable. */
  setBusy(text: string | null): void {
    const start = this.$('btn-start') as HTMLButtonElement;
    start.disabled = text !== null;
    start.classList.toggle('loading', text !== null);
    label(this.$('btn-start-label'), () => text ?? t('Mulai Main'));
    (this.$('btn-location') as HTMLButtonElement).disabled = text !== null;
  }

  private wireLocations(): void {
    this.listPlaces(LOCATIONS.filter((l) => !l.closed), this.$('loc-list'));
    this.$('btn-location').addEventListener('click', () => {
      this.startNext = false;
      this.openModal('modal-location');
    });
    this.$('btn-location-close').addEventListener('click', () => this.closeModal('modal-location'));
  }

  private wireCharacter(): void {
    const name = this.$('char-name') as HTMLInputElement;
    const count = this.$('char-count');
    const list = this.$('char-outfits');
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
    const timerText = (m: number) => (m ? t('{n} menit', { n: m }) : t('Tanpa batas waktu'));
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

    const select = (id: string) => {
      this.character = { ...this.character, outfit: id };
      void loadModel(outfitById(id).look.model!); // ready by the time the shift starts
      for (const b of list.querySelectorAll<HTMLButtonElement>('.outfit-btn')) {
        const on = b.dataset.outfit === id;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', String(on));
      }
      tabs.forEach((t, i) => t.classList.toggle('chosen', i === outfitById(id).group));
    };

    // Phones and tablets show one outfit group at a time, under three tabs.
    const tabs = OUTFIT_GROUPS.map((title, i) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'outfit-tab';
      tab.id = `outfit-tab-${i}`;
      label(tab, () => t(title));
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', `outfit-group-${i}`);
      tab.addEventListener('click', () => openTab(i));
      return tab;
    });
    const openTab = (n: number) => {
      tabs.forEach((t, i) => t.setAttribute('aria-selected', String(i === n)));
      list.querySelectorAll('.outfit-group').forEach((g, i) => g.classList.toggle('open', i === n));
    };
    const bar = document.createElement('div');
    bar.className = 'outfit-tabs';
    bar.setAttribute('role', 'tablist');
    onLanguage(() => bar.setAttribute('aria-label', t('Kostum')));
    bar.append(...tabs);

    list.replaceChildren(bar, ...OUTFIT_GROUPS.map((title, group) => {
      const section = document.createElement('div');
      section.className = 'outfit-group';
      section.id = `outfit-group-${group}`;
      if (TOUCH) {
        section.setAttribute('role', 'tabpanel');
        section.setAttribute('aria-labelledby', `outfit-tab-${group}`);
      }
      const heading = document.createElement('div');
      heading.className = 'outfit-group-title';
      label(heading, () => t(title));
      const grid = document.createElement('div');
      grid.className = 'outfit-grid';
      for (const o of OUTFITS.filter((x) => x.group === group)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'outfit-btn';
        b.dataset.outfit = o.id;
        const sw = document.createElement('span');
        sw.className = 'outfit-swatch' + (o.look.camo ? ' camo' : o.look.army ? ' army' : o.look.print ? ` ${o.look.print}-print` : '');
        sw.style.setProperty('--swatch', '#' + o.swatch.toString(16).padStart(6, '0'));
        sw.style.setProperty('--shirt', '#' + o.look.top.toString(16).padStart(6, '0'));
        const info = document.createElement('span');
        info.className = 'outfit-info';
        const name = document.createElement('span');
        name.className = 'outfit-label';
        label(name, () => t(o.label));
        const attr = document.createElement('small');
        attr.className = 'outfit-attr';
        label(attr, () => t(ATTRIBUTE_LABELS[o.attribute]));
        info.append(name, attr);
        b.append(sw, info);
        b.addEventListener('click', () => select(o.id));
        grid.append(b);
      }
      section.append(heading, grid);
      return section;
    }));
    select(this.character.outfit);
    openTab(outfitById(this.character.outfit).group);

    const start = () => {
      if (!nameOk()) {
        error.hidden = false;
        name.focus();
        return;
      }
      const c: CharacterData = {
        name: name.value.trim().slice(0, MAX_NAME_LENGTH),
        outfit: this.character.outfit,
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
      if (e.key === 'Enter') start();
    });
  }

  /** Same pin glyph as the "Mangkal di:" label beside the menu, reused for each row in the list. */
  private static locationPin(): SVGSVGElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'pin');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('fill-rule', 'evenodd');
    path.setAttribute('d', 'M12 2a7.5 7.5 0 0 0-7.5 7.5C4.5 15 12 22 12 22s7.5-7 7.5-12.5A7.5 7.5 0 0 0 12 2Zm0 10.2a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4Z');
    svg.append(path);
    return svg;
  }

  private listPlaces(places: GeoLocation[], into: HTMLElement): void {
    into.replaceChildren(
      ...places.map((l) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'loc-item';
        const row = document.createElement('span');
        row.className = 'loc-item-row';
        const name = document.createElement('strong');
        label(name, () => t(l.label));
        row.append(UIManager.locationPin(), name);
        // The cover's own badge takes itself away on its last day; these go with it.
        if (l.fresh && document.getElementById('menu-new')) {
          const badge = document.createElement('b');
          badge.className = 'loc-new';
          label(badge, () => t('Baru'));
          row.append(badge);
        }
        b.append(row);
        b.addEventListener('click', () => {
          this.closeModal('modal-location');
          this.cb.onLocation(l);
        });
        return b;
      }),
    );
  }

  setLocation(l: GeoLocation, notice: string): void {
    this.placed = true;
    label(this.$('menu-place-name'), () => t(l.label));
    label(this.$('btn-location'), () => t('Ganti jalan'));
    const n = this.$('menu-notice');
    label(n, () => t(notice));
    n.classList.toggle('hidden', !notice);
  }

  setBest(revenue: number): void {
    const b = this.$('menu-best');
    label(b, () => t('Rekor Diri Sendiri: {x}', { x: formatRupiah(revenue) }));
    b.classList.toggle('hidden', revenue <= 0);
  }

  private applyReducedMotion(): void {
    document.body.classList.toggle('reduced-motion', this.settings.reducedMotion);
    this.menuArt(!this.$('screen-menu').classList.contains('hidden'));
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
        if (outside && e.target === m) m.classList.add('hidden');
        outside = false;
      });
    }
  }

  /** Closes an open popup; false when there was none. */
  closeOpenModal(): boolean {
    const open = document.querySelector('.modal:not(.hidden)');
    open?.classList.add('hidden');
    return !!open;
  }

  private confirmed: () => void = () => {};

  /** Ask before doing something that cannot be undone; Batal, Esc or a click outside leaves things as they are. */
  private confirm(title: string, yes: string, then: () => void): void {
    this.$('confirm-title').textContent = t(title);
    this.$('btn-confirm-yes').textContent = t(yes);
    this.confirmed = then;
    this.openModal('modal-confirm');
    this.$('btn-confirm-no').focus(); // so Enter does not throw the shift away
  }

  /** There is only a map to look at while a shift is on. */
  setMapReady(on: boolean): void {
    (this.$('btn-map') as HTMLButtonElement).disabled = !on;
  }

  private openModal(id: string): void {
    this.$(id).classList.remove('hidden');
  }
  private closeModal(id: string): void {
    this.$(id).classList.add('hidden');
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
        this.$('opening-pct').textContent = `${Math.round(k * 100)}%`;
        el.setAttribute('aria-valuenow', String(Math.round(k * 100)));
        if (k < 1) return;
        clearInterval(tick);
        resolve();
        requestAnimationFrame(() => el.classList.add('leaving'));
        setTimeout(() => el.classList.add('hidden'), 400);
      }, 33);
    });
  }

  /** The game cover, moving, behind the main menu; a still when less motion or data is asked for. */
  private menuArt(on: boolean): void {
    const gif = this.$('menu-gif') as HTMLImageElement;
    const saver = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const still = saver || this.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (on && !still) {
      if (!gif.getAttribute('src')) gif.src = './cover.gif?v=2'; // raise v with a new picture: browsers keep it for a day
    } else gif.removeAttribute('src'); // stops decoding during play
  }

  /** The letters shown on Jeda's buttons, and the arrows to move between them. */
  private wirePauseKeys(): void {
    const keys: Record<string, string> = { KeyM: 'btn-map', KeyC: 'btn-keys-2', KeyS: 'btn-settings-2', KeyR: 'btn-restart', KeyQ: 'btn-quit' };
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
    (this.$('btn-restart') as HTMLButtonElement).disabled = fromMenu;
  }

  showScreen(name: ScreenName): void {
    if (name === 'pause') this.fillPause(!this.screens.menu.classList.contains('hidden'));
    this.menuArt(name === 'menu');
    for (const [key, el] of Object.entries(this.screens)) {
      el.classList.toggle('hidden', key !== name);
    }
    if (name === 'pause' && !TOUCH) this.$('btn-resume').focus(); // Enter resumes
  }

  setLoading(text: string): void {
    this.$('loading-text').textContent = text;
  }

  showError(message: string): void {
    this.$('error-text').textContent = message;
    this.showScreen('error');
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
