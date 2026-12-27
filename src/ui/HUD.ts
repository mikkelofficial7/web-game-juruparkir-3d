// HUD controller: writes session state into the DOM panels, only when values
// change. The radar draws itself (MiniMap.ts). Deliberately no
// tutorial or hint panels.

import { TOUCH } from '../app/device';
import * as THREE from 'three';
import type { NotifyKind, SessionState } from '../game/types';
import { formatRupiah, formatClock } from '../game/utils';

const NOTIF_ICONS: Record<NotifyKind, string> = {
  good: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 11v6"/><circle cx="12" cy="7.5" r="0.6" fill="currentColor"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.01"/></svg>',
  bad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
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
  private bubbleLayer = this.$('bubbles');
  private bubbleEls = new Map<object, HTMLDivElement>();

  /** Speech bubbles over vendors who are calling out, sized by distance. */
  bubbles(list: ReadonlyArray<{ x: number; z: number; vendor: { shout: string; shoutLeft: number; type: { label: string } } | null }>, camera: THREE.Camera, viewer: { x: number; z: number }): void {
    const seen = new Set<object>();
    for (const p of list) {
      const v = p.vendor;
      if (!v || v.shoutLeft <= 0) continue;
      const d = Math.hypot(p.x - viewer.x, p.z - viewer.z);
      if (d > 40) continue;
      this.v.set(p.x, 2.15, p.z).project(camera);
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
        el.textContent = v.shout;
        const s = document.createElement('small');
        s.textContent = v.type.label;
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

  setObjective(text: string): void {
    this.objective.textContent = text;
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
    this.timerLabel.textContent = open ? 'tanpa batas waktu' : left === 0 ? 'waktu habis' : 'sisa waktu jaga';
    this.timer.classList.toggle('open', open);
    this.timer.classList.toggle('warn', !open && left <= 60 && left > 30);
    this.timer.classList.toggle('danger', !open && left <= 30);
    this.timer.setAttribute('aria-label', open ? 'Tanpa batas waktu' : `Sisa ${Math.floor(left / 60)} menit ${left % 60} detik`);
  }

  update(s: SessionState): void {
    // The device's own clock, with the part of the day.
    const now = new Date();
    const part = dayPart(now.getHours());
    this.set(this.clock, 'clock', `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    if (this.last.part !== part.key + now.getDay()) {
      this.day.replaceChildren(HARI[now.getDay()], Object.assign(document.createElement('i'), { className: 'day-dot', textContent: ' · ' }), Object.assign(document.createElement('span'), { className: `day-part ${part.key}`, textContent: part.label }));
      this.last.part = part.key + now.getDay();
    }
    this.set(this.revenue, 'rev', formatRupiah(s.revenue));
    this.set(this.tx, 'tx', String(s.completedTransactions));

    // No timer, no target: the bar goes and the label says so.
    this.set(this.goalText, 'goal', s.target > 0 ? formatRupiah(s.target) : 'tidak ada');
    this.goalFill.parentElement!.hidden = !(s.target > 0);
    // Which target of the ladder is being worked on ("2/5"); all done shows a tick.
    const done = s.targetCount > 0 && s.targetStage >= s.targetCount;
    this.set(this.goalStep, 'step', s.targetCount ? (done ? `✓ ${s.targetCount}/${s.targetCount}` : `${s.targetStage + 1}/${s.targetCount}`) : '');
    const goal = s.target > 0 ? (done ? 100 : Math.min(100, Math.round((s.revenue / s.target) * 100))) : 0;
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

  /** Off duty: no clock, reputation or raid risk, as the lot is free parking. */
  setDuty(on: boolean): void {
    this.hud.classList.toggle('off-duty', !on);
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
