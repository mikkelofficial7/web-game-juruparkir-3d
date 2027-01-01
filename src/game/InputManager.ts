// Keyboard + mouse input: movement, jump, interact, bay choice, recentre, pause, and
// mouse look by pointer lock (click) or by dragging. Releases state on blur.

import { clamp } from './utils';

export class InputManager {
  keys = new Set<string>();
  // Accumulated mouse delta while looking; consumed by the camera each frame.
  lookDX = 0;
  lookDY = 0;
  zoomDelta = 0;
  looking = false;

  onInteract: (() => void) | null = null;
  /** P: anything that is not parking work, such as sitting down. */
  onAction: (() => void) | null = null;
  /** O: flashlight on or off. */
  onLight: (() => void) | null = null;
  /** I: a puff at a cigarette. */
  onSmoke: (() => void) | null = null;
  /** F: eat or drink something out of the pocket, or put away what is being eaten. */
  onEat: (() => void) | null = null;
  onJump: (() => void) | null = null;
  /** Shift, or the horn button: only heard while driving. */
  onHorn: (() => void) | null = null;
  onCycle: (() => void) | null = null;
  /** Ctrl+Shift+C: the popup for cheat codes. */
  onCheat: (() => void) | null = null;
  onPause: (() => void) | null = null;
  onRecenter: (() => void) | null = null;
  onBlur: (() => void) | null = null;

  /** On-screen arrows: x right, y forward, each -1, 0 or 1. */
  pad = { x: 0, y: 0 };
  /** The on-screen run button: keeps running ahead until something else is done. */
  running = false;
  /** The on-screen pedals, while driving. */
  pedals = { gas: false, brake: false };

  private _enabled = false;
  private unlockedAt = -1e9;
  private readonly moveCodes = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight',
  ]);

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.handleBlur);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Escape releases the pointer without a keydown event; treat it as pause.
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement || !this._enabled) return;
      this.unlockedAt = performance.now();
      this.onPause?.();
    });
  }

  setEnabled(v: boolean): void {
    this._enabled = v;
    if (v) return;
    this.clear();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  clear(): void {
    this.keys.clear();
    this.pad = { x: 0, y: 0 };
    this.running = false;
    this.pedals = { gas: false, brake: false };
    this.lookDX = this.lookDY = this.zoomDelta = 0;
    this.looking = false;
  }

  // Camera-relative movement vector (x = strafe, y = forward), normalized.
  getMoveVector(): { x: number; y: number; sprint: boolean } {
    let { x, y } = this.pad;
    if (this.running) {
      // Left and right steer; back brakes.
      if (y < 0 || this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.running = false;
      else y = 1;
    }
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.pedals.gas) y = 1;
    if (this.pedals.brake) y = -1; // the brake wins
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    const sprint = this.running || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    return { x, y, sprint };
  }

  /** Steering a vehicle: 1 right, -1 left; the on-screen arrows also know in between. */
  get turn(): number {
    const on = (a: string, b: string) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
    return clamp(this.pad.x + on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), -1, 1);
  }

  get interactHeld(): boolean {
    return this.keys.has('KeyE');
  }

  /** The on-screen action buttons work as the keys they stand for; both end a run. */
  press(code: 'KeyE' | 'KeyP'): void {
    if (!this._enabled) return;
    this.running = false;
    if (code === 'KeyE') this.onInteract?.();
    else this.onAction?.();
    this.keys.add(code);
  }
  release(code: 'KeyE' | 'KeyP'): void {
    this.keys.delete(code);
  }

  get enabled(): boolean {
    return this._enabled;
  }

  consumeLook(): { dx: number; dy: number } {
    const d = { dx: this.lookDX, dy: this.lookDY };
    this.lookDX = this.lookDY = 0;
    return d;
  }

  consumeZoom(): number {
    const z = this.zoomDelta;
    this.zoomDelta = 0;
    return z;
  }

  private isTypingTarget(el: EventTarget | null): boolean {
    const node = el as HTMLElement | null;
    if (!node) return false;
    const tag = node.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.isTypingTarget(e.target)) return;

    if (e.code === 'Escape') {
      if (performance.now() - this.unlockedAt < 300) return; // same key press that released the pointer
      this.onPause?.();
      return;
    }
    if (!this._enabled) return;

    if (e.code === 'KeyC' && e.ctrlKey && e.shiftKey) {
      e.preventDefault(); // some browsers open their inspector with it
      if (!e.repeat) this.onCheat?.();
      return;
    }

    if (this.moveCodes.has(e.code) || e.code === 'Space') e.preventDefault();

    if (e.code === 'KeyE' && !this.keys.has(e.code)) this.onInteract?.();
    if (e.code === 'KeyP' && !this.keys.has(e.code)) this.onAction?.();
    if (e.code === 'KeyO' && !e.repeat) this.onLight?.();
    if (e.code === 'KeyI' && !e.repeat) this.onSmoke?.();
    if (e.code === 'KeyF' && !e.repeat) this.onEat?.();
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) this.onHorn?.(); // on foot Shift runs
    if (e.code === 'Space' && !e.repeat) this.onJump?.();
    if (e.code === 'KeyQ' && !e.repeat) this.onCycle?.();
    if (e.code === 'KeyR' && !e.repeat) this.onRecenter?.();

    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.clear();
    this.onBlur?.();
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this._enabled) return;
    // Click-and-drag looks around via `looking` + mousemove deltas only — no pointer lock, so
    // dragging never pulls the browser into its fullscreen-like locked-cursor mode.
    if (e.button === 2 || e.button === 0) {
      this.looking = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2 || e.button === 0) this.looking = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this._enabled || (!this.looking && document.pointerLockElement !== this.canvas)) return;
    this.lookDX += e.movementX || 0;
    this.lookDY += e.movementY || 0;
  };

  private onWheel = (e: WheelEvent): void => {
    if (!this._enabled) return;
    e.preventDefault();
    this.zoomDelta += Math.sign(e.deltaY);
  };
}
