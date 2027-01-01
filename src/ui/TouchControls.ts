// Phones and tablets: arrows at the bottom left, a grid of buttons at the
// bottom right, dragging on the street to look round and pinching to zoom.
// Everything ends up in InputManager, as if it came from the keyboard.

import { signalMeter } from './Signal';
import type { InputManager } from '../game/InputManager';

const LOOK = 1.7; // a finger has less room than a mouse
const ZOOM_STEP = Math.log(1.12); // one wheel step, see CameraController.zoom

export class TouchControls {
  private $ = (id: string) => document.getElementById(id)!;
  private runButton = this.$('tc-run');
  private lightButton = this.$('tc-light');
  private pad = this.$('touch-pad');
  private padFinger: number | null = null;

  constructor(canvas: HTMLElement, private input: InputManager) {
    this.arrange();
    // The buttons make no menu click and never count as one.
    this.$('touch').addEventListener('click', (e) => e.stopPropagation());
    this.$('hud').addEventListener('contextmenu', (e) => e.preventDefault());
    this.wirePad();
    this.wireButtons();
    this.wireLook(canvas);
  }

  /** The corners belong to the thumbs: map, bays, notes, clock and money gather at the top. */
  private arrange(): void {
    const top = document.createElement('div');
    top.className = 'touch-top';
    const map = document.createElement('div');
    map.className = 'touch-map';
    map.append(this.$('minimap'), this.$('hud-blood'), this.$('hud-stamina')); // how much blood and breath is left, right below the map
    top.append(map, document.querySelector('.capacity-card')!);
    const clock = document.querySelector('.clock-card')!;
    document.querySelector('.hud-tr')!.prepend(clock); // left of the money and target
    const task = document.createElement('div');
    task.className = 'hud-card duty-card';
    task.append(...clock.querySelectorAll('.objective-text'));
    this.$('touch-duty').after(task, signalMeter()); // above the right-hand buttons
    document.querySelector('.hud-tl')!.append(top, this.$('notifications'));
  }

  private wirePad(): void {
    const { pad, input } = this;
    // One finger over the whole pad: it can slide from arrow to arrow, and between two for a diagonal.
    const aim = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (r.top + r.height / 2 - e.clientY) / (r.height / 2);
      const d = Math.hypot(x, y);
      if (d < 0.16) return this.steer(0, 0);
      // Driving: the arrows only steer; the pedals go and stop.
      const drive = !!this.$('hud').dataset.drive;
      // As far as the finger is from the middle: a little for a wide bend, near the arrow's edge all the way.
      if (drive) return this.steer(Math.sign(x) * Math.min(1, Math.max(0, Math.abs(x) - 0.12) / 0.5), 0);
      this.steer(Math.abs(x) / d > 0.38 ? Math.sign(x) : 0, Math.abs(y) / d > 0.38 ? Math.sign(y) : 0);
    };
    pad.addEventListener('pointerdown', (e) => {
      if (!input.enabled || this.padFinger !== null) return;
      this.padFinger = e.pointerId;
      pad.setPointerCapture(e.pointerId);
      aim(e);
    });
    pad.addEventListener('pointermove', (e) => e.pointerId === this.padFinger && aim(e));
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      pad.addEventListener(end, (e) => {
        if (e.pointerId !== this.padFinger) return;
        this.padFinger = null;
        this.steer(0, 0);
      });
    }
  }

  private steer(x: number, y: number): void {
    this.input.pad = { x, y };
  }

  private wireButtons(): void {
    const { input } = this;
    const on = (id: string, down: () => void, up?: () => void) => {
      const b = this.$(id);
      b.addEventListener('pointerdown', (e) => {
        if (!input.enabled) return;
        b.setPointerCapture(e.pointerId);
        b.classList.add('held');
        down();
      });
      for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        b.addEventListener(end, () => {
          b.classList.remove('held');
          up?.();
        });
      }
    };
    on('tc-run', () => (input.running = !input.running));
    on('tc-jump', () => input.onJump?.());
    on('tc-act', () => input.press('KeyE'), () => input.release('KeyE'));
    on('tc-act2', () => input.press('KeyP'), () => input.release('KeyP'));
    on('tc-light', () => input.onLight?.());
    on('tc-smoke', () => input.onSmoke?.());
    on('tc-eat', () => input.onEat?.());
    on('tc-cam', () => input.onRecenter?.());
    on('tc-horn', () => input.onHorn?.());
    on('tc-brake', () => (input.pedals.brake = true), () => (input.pedals.brake = false));
    on('tc-gas', () => (input.pedals.gas = true), () => (input.pedals.gas = false));
    // While driving, the line at the bottom gets off, and pauses: there are no buttons for it.
    this.$('prompt').addEventListener('click', () => {
      if (!this.$('hud').dataset.drive || !input.enabled) return;
      input.press('KeyP');
      input.release('KeyP');
    });
    this.$('fuel-act').addEventListener('click', () => {
      if (!input.enabled) return;
      input.press('KeyE');
      input.release('KeyE');
    });
    this.$('prompt-pause').addEventListener('click', (e) => {
      e.stopPropagation();
      if (input.enabled) input.onPause?.();
    });
    // On release: otherwise the same tap would land on the popup that opens under the finger.
    this.$('tc-esc').addEventListener('click', () => input.enabled && input.onPause?.());
    this.$('prompt-cycle').addEventListener('pointerdown', () => input.enabled && input.onCycle?.());
  }

  private wireLook(canvas: HTMLElement): void {
    const { input } = this;
    const fingers = new Map<number, { x: number; y: number }>();
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !input.enabled) return;
      canvas.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    canvas.addEventListener('pointermove', (e) => {
      const was = fingers.get(e.pointerId);
      if (!was) return;
      const now = { x: e.clientX, y: e.clientY };
      fingers.set(e.pointerId, now);
      if (!input.enabled) return;
      if (fingers.size === 1) {
        input.lookDX += (now.x - was.x) * LOOK;
        input.lookDY += (now.y - was.y) * LOOK;
        return;
      }
      const other = [...fingers].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(was.x - other.x, was.y - other.y), after = Math.hypot(now.x - other.x, now.y - other.y);
      if (before > 10 && after > 10) input.zoomDelta -= Math.log(after / before) / ZOOM_STEP;
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(end, (e) => fingers.delete(e.pointerId));
  }

  /** Light up what is on, once a frame. */
  update(lightOn: boolean): void {
    const { pad, running } = this.input;
    this.runButton.classList.toggle('on', running);
    this.lightButton.classList.toggle('on', lightOn);
    for (const b of this.pad.children as Iterable<Element> & HTMLCollection) {
      const [x, y] = (b as HTMLElement).dataset.pad!.split(',').map(Number);
      b.classList.toggle('held', (x !== 0 && x === pad.x) || (y !== 0 && y === pad.y));
    }
  }
}
