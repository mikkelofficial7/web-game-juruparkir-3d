// Screens, menus, location choice, settings and the session summary.

import { LOCATIONS } from '../geo/GeoConfig';
import type { GeoLocation } from '../geo/types';
import type { Quality, Settings } from '../game/types';
import { SaveManager } from '../game/SaveManager';
import { formatRupiah } from '../game/utils';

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
  bonus: number;
}

export interface UICallbacks {
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onRetry: () => void;
  onSettingsChange: (s: Settings) => void;
  onLocation: (l: GeoLocation) => void;
  onClick: () => void;
}

type ScreenName = 'menu' | 'pause' | 'summary' | 'loading' | 'error' | null;

export class UIManager {
  private $ = (id: string) => document.getElementById(id)!;
  private settings: Settings;

  private screens = {
    menu: this.$('screen-menu'),
    pause: this.$('screen-pause'),
    summary: this.$('screen-summary'),
    loading: this.$('screen-loading'),
    error: this.$('screen-error'),
  };

  constructor(private cb: UICallbacks) {
    this.settings = SaveManager.loadSettings();
    this.wireButtons();
    this.wireSettings();
    this.wireLocations();
    this.applyReducedMotion();
  }

  getSettings(): Settings {
    return this.settings;
  }

  private wireButtons(): void {
    const on = (id: string, f: () => void) => this.$(id).addEventListener('click', f);
    on('btn-start', () => this.cb.onStart());
    on('btn-resume', () => this.cb.onResume());
    on('btn-restart', () => this.cb.onRestart());
    on('btn-quit', () => this.cb.onMenu());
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
    this.$('btn-credits').addEventListener('click', () => this.openModal('modal-credits'));
    this.$('btn-credits-close').addEventListener('click', () => this.closeModal('modal-credits'));
  }

  private wireSettings(): void {
    const vol = this.$('set-volume') as HTMLInputElement;
    const sens = this.$('set-sens') as HTMLInputElement;
    const inv = this.$('set-invert') as HTMLInputElement;
    const red = this.$('set-reduced') as HTMLInputElement;
    const qual = this.$('set-quality') as HTMLSelectElement;

    vol.value = String(this.settings.volume);
    sens.value = String(this.settings.sensitivity);
    inv.checked = this.settings.invertY;
    red.checked = this.settings.reducedMotion;
    qual.value = this.settings.quality;

    const commit = () => {
      this.settings = {
        volume: Number(vol.value),
        sensitivity: Number(sens.value),
        invertY: inv.checked,
        reducedMotion: red.checked,
        quality: qual.value as Quality,
      };
      SaveManager.saveSettings(this.settings);
      this.applyReducedMotion();
      this.cb.onSettingsChange(this.settings);
    };
    for (const el of [vol, sens, inv, red, qual]) el.addEventListener('input', commit);
  }

  // --- Locations: a plain text list, no map ------------------------------

  private wireLocations(): void {
    this.listPlaces(LOCATIONS, this.$('loc-list'));
    this.$('btn-location').addEventListener('click', () => this.openModal('modal-location'));
    this.$('btn-location-close').addEventListener('click', () => this.closeModal('modal-location'));
  }

  private listPlaces(places: GeoLocation[], into: HTMLElement): void {
    into.replaceChildren(
      ...places.map((l) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'loc-item';
        const name = document.createElement('strong');
        name.textContent = l.label;
        b.append(name);
        b.addEventListener('click', () => {
          this.closeModal('modal-location');
          this.cb.onLocation(l);
        });
        return b;
      }),
    );
  }

  setLocation(l: GeoLocation, notice: string): void {
    this.$('menu-place-name').textContent = l.label;
    const n = this.$('menu-notice');
    n.textContent = notice;
    n.classList.toggle('hidden', !notice);
  }

  setBest(revenue: number): void {
    const b = this.$('menu-best');
    b.textContent = `Rekor pendapatan: ${formatRupiah(revenue)}`;
    b.classList.toggle('hidden', revenue <= 0);
  }

  private applyReducedMotion(): void {
    document.body.classList.toggle('reduced-motion', this.settings.reducedMotion);
  }

  /** Closes an open popup; false when there was none. */
  closeOpenModal(): boolean {
    const open = document.querySelector('.modal:not(.hidden)');
    open?.classList.add('hidden');
    return !!open;
  }

  private openModal(id: string): void {
    this.$(id).classList.remove('hidden');
  }
  private closeModal(id: string): void {
    this.$(id).classList.add('hidden');
  }

  showScreen(name: ScreenName): void {
    for (const [key, el] of Object.entries(this.screens)) {
      el.classList.toggle('hidden', key !== name);
    }
  }

  setLoading(text: string): void {
    this.$('loading-text').textContent = text;
  }

  showError(message: string): void {
    this.$('error-text').textContent = message;
    this.showScreen('error');
  }

  showTooSmall(v: boolean): void {
    this.$('screen-toosmall').classList.toggle('hidden', !v);
  }

  showSummary(s: SummaryData): void {
    this.$('summary-title').textContent = s.title;
    this.$('summary-rating').textContent =
      '★'.repeat(s.rating) + '☆'.repeat(3 - s.rating);

    const rows: Array<[string, string, boolean]> = [
      ['Total Pendapatan', formatRupiah(s.revenue), false],
      ['Transaksi Selesai', String(s.transactions), false],
      ['Mobil / Motor Dilayani', `${s.cars} / ${s.motorcycles}`, false],
      ['Insiden / Penalti', String(s.incidents), s.incidents > 0],
      ['Reputasi Akhir', Math.round(s.reputation) + '%', false],
      ['Target', formatRupiah(s.target), false],
    ];
    const container = this.$('summary-rows');
    container.innerHTML = '';
    for (const [k, v, neg] of rows) {
      const row = document.createElement('div');
      row.className = 'result-row' + (neg ? ' negative' : '');
      row.innerHTML = `<span>${k}</span><strong>${v}</strong>`;
      container.appendChild(row);
    }

    const bonusEl = this.$('summary-bonus');
    if (s.bonus > 0) {
      bonusEl.textContent = 'Bonus Target: +' + formatRupiah(s.bonus);
      bonusEl.classList.remove('hidden');
    } else {
      bonusEl.classList.add('hidden');
    }

    this.showScreen('summary');
  }
}
