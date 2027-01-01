// HUD controller: writes session state into the DOM panels, only when values
// change. The radar draws itself (MiniMap.ts). Deliberately no
// tutorial or hint panels.

import { Speedometer } from './Speedometer';
import { TOUCH } from '../app/device';
import * as THREE from 'three';
import type { Weather, WeatherIcon } from '../geo/WeatherClient';
import type { NotifyKind, SessionState } from '../game/types';
import { clamp, formatRupiah, formatClock } from '../game/utils';
import { label, language, onLanguage, t } from '../i18n';

const NOTIF_ICONS: Record<NotifyKind, string> = {
  good: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 11v6"/><circle cx="12" cy="7.5" r="0.6" fill="currentColor"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.01"/></svg>',
  bad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
};

const CLOUD = '<path d="M7 17.500a4 4 0 0 1-.4-7.980 5.500 5.500 0 0 1 10.600-.7A4.400 4.400 0 0 1 17 17.500Z"/>';
const HIGH = '<path d="M7 14a3.600 3.600 0 0 1-.4-7.180 5 5 0 0 1 9.700-.6A4 4 0 0 1 16.500 14Z"/>';
const WEATHER_ICONS: Record<WeatherIcon, string> = {
  sun: '<circle cx="12" cy="12" r="4.200"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700"/>',
  part: '<path d="M15.500 3v1.500M21 8.500h-1.500M19.600 4.400l-1.100 1.100M18.800 11.200A3.800 3.800 0 0 0 12.200 7"/><path d="M6.500 19.500a3.600 3.600 0 0 1-.3-7.180 5 5 0 0 1 9.600-.4A3.900 3.900 0 0 1 15.500 19.500Z"/>',
  cloud: CLOUD,
  fog: HIGH + '<path d="M4 17.500h16M6.500 21h11"/>',
  rain: HIGH + '<path d="M8 17l-1.200 3.500M12.500 17l-1.200 3.500M17 17l-1.200 3.500"/>',
  storm: HIGH + '<path d="M12.800 15.500 10 19h3.500L11 22.500"/>',
};

const MAX_NOTIFS = 3;

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Part of the day for a device hour: pagi 04–10, siang 11–14, sore 15–17, malam 18–03. */
export function dayPart(hour: number): { key: 'pagi' | 'siang' | 'sore' | 'malam'; label: string } {
  if (hour >= 4 && hour < 11) return { key: 'pagi', label: 'Pagi' };
  if (hour >= 11 && hour < 15) return { key: 'siang', label: 'Siang' };
  if (hour >= 15 && hour < 18) return { key: 'sore', label: 'Sore' };
  return { key: 'malam', label: 'Malam' };
}

/** A distance in words: "80 m", "1,2 km". */
export function farText(m: number): string {
  return m < 995 ? `${Math.round(m / (m < 100 ? 1 : 10)) * (m < 100 ? 1 : 10)} m` : `${(m / 1000).toFixed(1).replace('.', language() === 'id' ? ',' : '.')} km`;
}

export class HUD {
  private $ = (id: string) => document.getElementById(id)!;

  private hud = this.$('hud');
  private clock = this.$('hud-clock');
  private day = this.$('hud-day');
  private name = this.$('hud-name');
  private objective = this.$('hud-objective');
  private revenue = this.$('hud-revenue');
  private tx = this.$('hud-tx');

  private timer = this.$('hud-timer');
  private timerRing = this.$('timer-ring-fill');
  private timerDigits = this.$('timer-digits');
  private timerLabel = this.$('timer-label');

  private goalFill = this.$('goal-fill');
  private goalText = this.$('hud-goal');
  private goalStep = this.$('hud-goal-step');
  private incoming = this.$('hud-incoming');

  private repVal = this.$('rep-val');
  private repFill = this.$('rep-fill');
  private riskVal = this.$('risk-val');
  private riskFill = this.$('risk-fill');

  private promptEl = this.$('prompt');
  private promptLabel = this.$('prompt-label');
  private promptCycle = this.$('prompt-cycle');
  private calloutEl = this.$('callout');
  private mapNoteEl = this.$('map-note');
  private v = new THREE.Vector3();
  private notifs = this.$('notifications');
  private dutyNotes = this.$('duty-notes'); // above the right-hand buttons, phones and tablets

  private last: Record<string, string | number> = {};
  private weather: Weather | null = null;
  private bubbleLayer = this.$('bubbles');
  private bubbleEls = new Map<object, HTMLDivElement>();

  /** Speech bubbles over vendors who are calling out, sized by distance. */
  bubbles(list: ReadonlyArray<{ x: number; z: number; y?: number; vendor: { shout: string; shoutLeft: number; type: { label: string } } | null }>, camera: THREE.Camera, viewer: { x: number; z: number }): void {
    const seen = new Set<object>();
    for (const p of list) {
      const v = p.vendor;
      if (!v || v.shoutLeft <= 0) continue;
      const d = Math.hypot(p.x - viewer.x, p.z - viewer.z);
      if (d > 40) continue;
      this.v.set(p.x, 2.15 + (p.y ?? 0), p.z).project(camera);
      if (this.v.z > 1 || Math.abs(this.v.x) > 1.1 || Math.abs(this.v.y) > 1.1) continue;
      seen.add(v);
      let el = this.bubbleEls.get(v);
      if (!el) {
        el = document.createElement('div');
        el.className = 'bubble';
        this.bubbleLayer.append(el);
        this.bubbleEls.set(v, el);
      }
      const text = `${v.shout}|${v.type.label}`;
      if (el.dataset.text !== text) {
        el.dataset.text = text;
        el.textContent = t(v.shout);
        const s = document.createElement('small');
        s.textContent = t(v.type.label);
        el.prepend(s);
      }
      const x = (this.v.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-this.v.y * 0.5 + 0.5) * window.innerHeight;
      const k = Math.max(0.6, Math.min(1.1, 9 / Math.max(d, 1)));
      el.style.opacity = String(Math.min(1, v.shoutLeft / 0.3));
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${k.toFixed(2)})`;
    }
    for (const [k, el] of this.bubbleEls) {
      if (seen.has(k)) continue;
      el.remove();
      this.bubbleEls.delete(k);
    }
  }

  setVisible(v: boolean): void {
    this.hud.classList.toggle('hidden', !v);
    this.hud.setAttribute('aria-hidden', String(!v));
  }

  constructor() {
    // Everything is written again in the new language.
    onLanguage(() => {
      this.last = {};
      this.setWeather(this.weather);
    });
  }

  /** Beside the clock and in Jeda; null (not known, no connection) hides it. */
  setWeather(w: Weather | null): void {
    this.weather = w;
    const row = this.$('hud-weather');
    row.hidden = this.$('pause-weather').hidden = !w;
    if (!w) return;
    const text = `${w.temp}° ${language() === 'en' ? w.labelEn : w.label}`;
    row.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WEATHER_ICONS[w.icon]}</svg><span>${text}</span>`;
    this.$('pause-weather-now').textContent = text;
    this.$('pause-weather-icon').innerHTML = row.querySelector('svg')!.outerHTML;
    this.$('pause-weather').dataset.place = w.place ?? '';
  }

  setObjective(text: string): void {
    label(this.objective, () => t(text));
  }

  setName(name: string): void {
    this.set(this.name, 'name', name);
  }

  private set(el: HTMLElement, key: string, text: string): void {
    if (this.last[key] !== text) {
      el.textContent = text;
      this.last[key] = text;
    }
  }

  /** The shift timer under the money: ring empties, colour turns amber then red. */
  private updateTimer(s: SessionState): void {
    const open = !(s.duration > 0);
    const left = open ? 0 : Math.max(0, Math.ceil(s.timeRemaining));
    const key = open ? 'open' : String(left);
    if (this.last.timer === key) return;
    this.last.timer = key;
    const share = open ? 1 : left / s.duration;
    this.timerRing.style.strokeDashoffset = String(113.1 * (1 - share));
    this.timerDigits.textContent = open ? '∞' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    this.timerLabel.textContent = t(open ? 'tanpa batas waktu' : left === 0 ? 'waktu habis' : 'sisa waktu jaga');
    this.timer.classList.toggle('open', open);
    this.hud.classList.toggle('casual', open); // playing at ease: no card with the bays, reputation and raid risk
    this.timer.classList.toggle('warn', !open && left <= 60 && left > 30);
    this.timer.classList.toggle('danger', !open && left <= 30);
    this.timer.setAttribute('aria-label', open ? t('Tanpa batas/bermain santai') : t('Sisa {m} menit {s} detik', { m: Math.floor(left / 60), s: left % 60 }));
  }

  update(s: SessionState): void {
    // The device's own clock, with the part of the day.
    const now = new Date();
    const part = dayPart(now.getHours());
    this.set(this.clock, 'clock', `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    if (this.last.part !== part.key + now.getDay()) {
      this.day.replaceChildren(t(HARI[now.getDay()]), Object.assign(document.createElement('i'), { className: 'day-dot', textContent: ' · ' }), Object.assign(document.createElement('span'), { className: `day-part ${part.key}`, textContent: t(part.label) }));
      this.last.part = part.key + now.getDay();
    }
    this.set(this.revenue, 'rev', formatRupiah(s.revenue));
    this.revenue.classList.toggle('debt', s.revenue < 0);
    this.set(this.tx, 'tx', String(s.completedTransactions));

    // No timer, no target: the bar goes and the label says so.
    this.set(this.goalText, 'goal', s.target > 0 ? formatRupiah(s.target) : t('tidak ada'));
    this.goalFill.parentElement!.hidden = !(s.target > 0);
    // Which target of the ladder is being worked on ("2/5"); all done shows a tick.
    const done = s.targetCount > 0 && s.targetStage >= s.targetCount;
    this.set(this.goalStep, 'step', s.targetCount ? (done ? `✓ ${s.targetCount}/${s.targetCount}` : `${s.targetStage + 1}/${s.targetCount}`) : '');
    const goal = s.target > 0 ? (done ? 100 : clamp(Math.round((s.revenue / s.target) * 100), 0, 100)) : 0;
    if (this.last.goalPct !== goal) {
      this.goalFill.style.width = goal + '%';
      this.last.goalPct = goal;
    }
    this.set(this.incoming, 'inc', String(s.incoming));
    for (const [key, c] of [['car', s.cars], ['moto', s.motorcycles]] as const) {
      this.set(this.$(`${key}-free`), key + 'f', String(c.total - c.used));
      this.set(this.$(`${key}-used`), key + 'u', `${c.used}/${c.total}`);
      const full = c.used >= c.total;
      if (this.last[key + 'full'] !== String(full)) {
        this.$(`${key}-row`).classList.toggle('full', full);
        this.last[key + 'full'] = String(full);
      }
    }
    this.updateTimer(s);

    const rep = Math.round(s.reputation);
    if (this.last.rep !== rep) {
      this.repFill.style.width = rep + '%';
      this.set(this.repVal, 'repv', rep + '%');
      this.last.rep = rep;
    }
    const risk = Math.round(s.risk);
    if (this.last.risk !== risk) {
      this.riskFill.style.width = risk + '%';
      this.riskFill.style.background = risk > 70 ? '#e74c3c' : risk > 40 ? '#f39c12' : '#e67e22';
      this.set(this.riskVal, 'riskv', risk + '%');
      this.last.risk = risk;
    }
    const blood = `${Math.round((s.blood / s.bloodMost) * 100)}%`;
    if (this.last.blood !== blood) {
      this.last.blood = blood;
      this.$('blood-fill').style.width = blood;
      this.$('hud-blood').setAttribute('aria-label', `${t('Darah')} ${blood}`);
    }
    const stamina = `${(s.stamina * 100).toFixed(1)}%`; // in steps too small to see
    if (this.last.stamina !== stamina) {
      this.last.stamina = stamina;
      this.$('stamina-fill').style.width = stamina;
      this.$('hud-stamina').setAttribute('aria-label', `${t('Stamina')} ${Math.round(s.stamina * 100)}%`);
    }
    if (this.last.smokes !== s.smokes) {
      this.last.smokes = s.smokes;
      this.$('hud-smokes').hidden = !s.smokes;
      this.$('smoke-val').textContent = this.$('tc-smoke-n').textContent = String(s.smokes);
      this.hud.toggleAttribute('data-smokes', s.smokes > 0);
    }
    const snack = `${s.snacks} ${s.eating}`;
    if (this.last.snacks !== snack) {
      this.last.snacks = snack;
      this.$('hud-snacks').hidden = !s.snacks && !s.eating;
      this.$('snack-label').textContent = t(s.eating ? 'Simpan makanan' : 'Makan / minum');
      this.$('snack-val').textContent = this.$('tc-eat-n').textContent = s.snacks ? String(s.snacks) : '';
      this.$('tc-eat').classList.toggle('on', s.eating);
      this.hud.toggleAttribute('data-snacks', s.snacks > 0 || s.eating);
    }
  }

  /** `press` is the key shown: E for parking, P for anything else (sitting). */
  showPrompt(label: string, cycle: boolean, hold: boolean, press = 'E'): void {
    const key = `${label}|${cycle}|${hold}|${press}`;
    if (this.last.prompt === key) return;
    this.last.prompt = key;
    this.promptLabel.textContent = label.replace(/Rp /g, 'Rp\u00a0'); // never split a price
    const cap = document.getElementById('prompt-key')!;
    if (TOUCH) {
      // The picture of the button to press, which lights up as well.
      cap.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${press === 'E' ? 'act' : 'act2'}"/></svg>`;
      this.hud.dataset.press = press;
    } else cap.textContent = press;
    this.promptCycle.classList.toggle('hidden', !cycle);
    this.promptEl.classList.toggle('hold', hold);
    this.promptEl.classList.remove('hidden');
    if (TOUCH) this.hugLabel();
  }

  /** A label on two lines keeps the full width; make it as wide as its text, so picture and text sit in the middle. */
  private hugLabel(): void {
    const el = this.promptLabel;
    el.style.width = '';
    const text = document.createRange();
    text.selectNodeContents(el);
    const w = text.getBoundingClientRect().width;
    if (w) el.style.width = `${Math.ceil(w) + 1}px`;
  }

  private fuelAct = this.$('fuel-act');
  private borderNote = this.$('border-note');

  /** Filling up, over the line about getting out; null while there is no pump beside the vehicle. */
  showFuel(label: string | null): void {
    if (this.last.fuel === (label ?? '')) return;
    this.last.fuel = label ?? '';
    this.fuelAct.classList.toggle('hidden', !label);
    if (!label) return;
    this.$('fuel-label').textContent = label;
    if (TOUCH) this.$('fuel-key').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-act"/></svg>';
  }

  /** Near another city whose map is still on its way: how far it is; null hides it. */
  showBorder(label: string | null): void {
    if (this.last.border === (label ?? '')) return;
    this.last.border = label ?? '';
    this.borderNote.classList.toggle('hidden', !label);
    if (label) this.borderNote.textContent = label;
  }

  hidePrompt(): void {
    if (this.last.prompt === '') return;
    this.promptEl.classList.add('hidden');
    delete this.hud.dataset.press;
    this.last.prompt = '';
    this.hideCallout();
  }

  /** What the attendant is shouting, shown above their head. */
  /** A line at the top while more of the map is loading. */
  mapNote(text: string): void {
    if (this.mapNoteEl.textContent !== text) this.mapNoteEl.textContent = text;
    this.mapNoteEl.classList.toggle('hidden', !text);
  }

  private speedo = new Speedometer();
  private driving: string | null = null;

  /** Driving: the buttons for it (phones and tablets) and the dial; a bicycle has none. */
  setDrive(kind: 'moto' | 'bicycle' | 'car' | null, kmh: number, fuel = 1, low = false): void {
    if (!this.speedo.el.parentElement) {
      if (TOUCH) this.hud.append(this.speedo.el);
      else this.hud.querySelector('.capacity-card')!.before(this.speedo.el); // above the reputation card
    }
    this.speedo.set(kind && kind !== 'bicycle' ? kmh : null, fuel, low);
    if (this.driving === kind) return;
    this.driving = kind;
    if (kind) this.hud.dataset.drive = kind;
    else delete this.hud.dataset.drive;
  }

  /** Off duty: no clock, reputation or raid risk, as the lot is free parking. */
  setDuty(on: boolean): void {
    this.hud.classList.toggle('off-duty', !on);
  }

  /** Working at another blue P: its bays, instead of the note that the lot is free parking. */
  setPost(on: boolean): void {
    this.hud.classList.toggle('at-post', on);
  }

  callout(text: string): void {
    this.calloutEl.textContent = text;
    this.calloutEl.classList.remove('hidden');
  }

  hideCallout(): void {
    this.calloutEl.classList.add('hidden');
  }

  placeCallout(p: THREE.Vector3, camera: THREE.Camera): void {
    if (this.calloutEl.classList.contains('hidden')) return;
    this.v.set(p.x, 2.05, p.z).project(camera);
    const x = (this.v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this.v.y * 0.5 + 0.5) * window.innerHeight;
    this.calloutEl.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  private goalEl = this.$('goal');
  /** The spot chosen on the map: its pin over the place itself, or at the edge of the screen on that side, and how far it is. */
  showGoal(pin: { x: number; z: number } | null, camera: THREE.Camera, far: number): void {
    this.goalEl.classList.toggle('hidden', !pin);
    if (!pin) return;
    const text = farText(far);
    if (this.last.goal !== text) this.$('goal-far').textContent = this.last.goal = text;
    this.v.set(pin.x, 1.2, pin.z).applyMatrix4(camera.matrixWorldInverse);
    const side = this.v.x < 0 ? -1 : 1, behind = this.v.z > -0.5;
    if (!behind) this.v.applyMatrix4(camera.projectionMatrix);
    // Below the figures at the top, above the buttons at the bottom, clear of both sides.
    const edge = TOUCH ? 0.62 : 0.86;
    const out = behind || Math.abs(this.v.x) > edge;
    const x = out ? side * edge : this.v.x, y = behind ? 0 : Math.max(-0.2, Math.min(0.42, this.v.y));
    this.goalEl.dataset.side = out ? (side < 0 ? 'left' : 'right') : '';
    this.goalEl.style.transform = `translate(-50%, -100%) translate(${((x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px, ${((-y * 0.5 + 0.5) * window.innerHeight).toFixed(1)}px)`;
  }

  /** On duty or not, and how customers react: stacked above the right-hand buttons on phones and tablets. */
  notifyDuty(message: string, kind: NotifyKind): void {
    this.notify(message, kind, TOUCH ? this.dutyNotes : this.notifs);
  }

  notify(message: string, kind: NotifyKind = 'info', box = this.notifs): void {
    const el = document.createElement('div');
    el.className = 'notif ' + kind;
    const ic = document.createElement('span');
    ic.className = 'notif-ic';
    ic.innerHTML = NOTIF_ICONS[kind];
    const txt = document.createElement('span');
    txt.textContent = message;
    el.append(ic, txt);
    box.appendChild(el);

    window.setTimeout(() => el.classList.add('out'), 2400);
    window.setTimeout(() => el.remove(), 2900);
    while (box.children.length > MAX_NOTIFS) {
      box.firstChild?.remove();
    }
  }

  clearNotifications(): void {
    this.notifs.innerHTML = '';
    this.dutyNotes.innerHTML = '';
  }
}
