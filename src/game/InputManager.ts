// Keyboard + mouse input: movement, jump, interact, bay choice, recentre, pause, and
// mouse look by pointer lock (click) or by dragging. Releases state on blur.

export class InputManager {
  keys = new Set<string>();
  // Accumulated mouse delta while looking; consumed by the camera each frame.
  lookDX = 0;
  lookDY = 0;
  zoomDelta = 0;
  looking = false;

  onInteract: (() => void) | null = null;
  onJump: (() => void) | null = null;
  onCycle: (() => void) | null = null;
  onPause: (() => void) | null = null;
  /** Escape while fullscreen: only closes a popup, never pauses. */
  onEscape: (() => void) | null = null;
  onRecenter: (() => void) | null = null;
  onBlur: (() => void) | null = null;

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
    // Leaving fullscreen with Escape also drops the pointer; remember when.
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) this.leftFullscreenAt = performance.now();
    });
    // Escape releases the pointer without a keydown event; treat it as pause,
    // except in fullscreen, where Escape never pauses.
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement || !this._enabled) return;
      this.unlockedAt = performance.now();
      if (this.fullscreen) return;
      // The fullscreen exit may be reported just after; wait for it.
      window.setTimeout(() => {
        if (!this.fullscreen && performance.now() - this.leftFullscreenAt > 400) this.onPause?.();
      }, 120);
    });
  }

  private leftFullscreenAt = -1e9;

  /** Fullscreen by the page (Fullscreen API) or by the browser (F11, the green button). */
  get fullscreen(): boolean {
    if (document.fullscreenElement) return true;
    return window.innerWidth >= screen.width - 1 && window.innerHeight >= screen.height - 1;
  }

  setEnabled(v: boolean): void {
    this._enabled = v;
    if (v) return;
    this.clear();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  clear(): void {
    this.keys.clear();
    this.lookDX = this.lookDY = this.zoomDelta = 0;
    this.looking = false;
  }

  // Camera-relative movement vector (x = strafe, y = forward), normalized.
  getMoveVector(): { x: number; y: number; sprint: boolean } {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    return { x, y, sprint };
  }

  get interactHeld(): boolean {
    return this.keys.has('KeyE');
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
      if (this.fullscreen || performance.now() - this.leftFullscreenAt < 400) this.onEscape?.();
      else this.onPause?.();
      return;
    }
    if (e.code === 'KeyP' && !e.repeat) {
      this.onPause?.(); // works in fullscreen too, where Escape does not pause
      return;
    }
    if (!this._enabled) return;

    if (this.moveCodes.has(e.code) || e.code === 'Space') e.preventDefault();

    if (e.code === 'KeyE' && !this.keys.has(e.code)) this.onInteract?.();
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
    if (e.button === 2 || e.button === 0) {
      this.looking = true;
      if (e.button === 0 && !document.pointerLockElement) {
        // Unavailable in some embeds; dragging still works there.
        void Promise.resolve(this.canvas.requestPointerLock?.()).catch(() => {});
      }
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
