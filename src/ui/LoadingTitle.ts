// The black loading screen: the title being scratched free, and the sound that goes with it when the
// page is opened (not on a refresh). The screen stays until the sound is over, and never leaves the
// title half scratched. Kept small: it runs before the game itself is there.

import { RELOADED } from '../app/device';

/** Moments of the scratching, as in menus.css: whole from here to there, gone again at 1. */
const WHOLE = [0.54, 0.66] as const;

const strokes = (): Animation[] => [...document.querySelectorAll('#scratches path')].flatMap((p) => p.getAnimations());
const lasts = (a: Animation): number => Number(a.effect!.getComputedTiming().duration);
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** The sound, from the moment it is tried until it is over (or the browser refuses it); null when there is none. */
let sound: Promise<void> | null = null;

/** Scratch at such a pace that the title is whole just as the sound ends, `ms` from now. */
function pace(ms: number): void {
  for (const a of strokes()) {
    const from = Number(document.timeline.currentTime ?? performance.now()), at = (Number(a.currentTime) / lasts(a)) % 1;
    const left = performance.now() + ms - from, once = 0.57 - at;
    const rounds = once + Math.max(once > 0 ? 0 : 1, Math.round(left / lasts(a) - once));
    a.playbackRate = (rounds * lasts(a)) / left;
  }
}

/** Resolves when it is over; at once when the browser does not allow it. */
function play(a: HTMLAudioElement): Promise<boolean> {
  return a.play().then(() => {
    const left = (a.duration - a.currentTime) * 1000;
    pace(left);
    // By the clock as well: a sound that is held up does not hold up the game.
    return Promise.race([new Promise<void>((done) => a.addEventListener('ended', () => done(), { once: true })), pause(left + 400)]).then(() => true);
  }, () => false);
}

/** Called as soon as the loading screen shows. */
export function openWithSound(): void {
  const screen = document.getElementById('screen-loading');
  if (RELOADED || !screen) return;
  let volume = 80;
  try {
    volume = Number((JSON.parse(localStorage.getItem('pas.settings.v1') ?? 'null') as { volume?: number } | null)?.volume ?? volume);
  } catch {
    /* unreadable: the usual volume */
  }
  if (!(volume > 0)) return;
  const audio = new Audio();
  audio.volume = Math.min(1, volume / 100);
  // As a whole: Safari cannot play a file the service worker hands out in one piece.
  const file = fetch('./loading_sound.mp3').then(async (r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    audio.src = URL.createObjectURL(await r.blob());
    return true;
  }).catch(() => false);
  // A slow connection does not hold up the game.
  sound = Promise.race([file, pause(1500).then(() => false)]).then(async (there) => {
    if (!there || screen.classList.contains('hidden') || document.hidden || (await play(audio))) return;
    // Browsers keep a page silent until it is touched: then with the first click, tap or key, while this screen is there.
    const touched = (): void => {
      const shown = !screen.classList.contains('hidden');
      if (shown && audio.paused) sound = play(audio).then((heard) => (heard ? undefined : listen(true)));
      listen(false);
    };
    const listen = (on: boolean): void => TOUCHES.forEach((e) => (on ? window.addEventListener(e, touched, true) : window.removeEventListener(e, touched, true)));
    listen(true);
  });
  document.addEventListener('visibilitychange', () => document.hidden && audio.pause());
}
const TOUCHES = ['pointerdown', 'pointerup', 'keydown'] as const;

/**
 * Loading is done: resolves once the sound is over and the title is whole, or scratched away again, and
 * keeps it that way. False when nothing moves (screen not shown, less motion).
 */
export async function titleDone(): Promise<boolean> {
  for (;;) {
    const heard = sound;
    await heard;
    const all = strokes(), a = all[0];
    if (a?.playState === 'running') {
      // By the clock: `currentTime` stands still while the page is busy.
      const now = performance.now(), at = (((now - Number(a.startTime ?? now)) * a.playbackRate) / lasts(a)) % 1;
      const wait = at < WHOLE[0] ? WHOLE[0] - at : at <= WHOLE[1] ? 0 : 0.999 - at;
      await pause((wait * lasts(a)) / a.playbackRate);
    }
    if (sound !== heard) continue; // it has only just begun
    for (const s of all) s.pause();
    return !!a;
  }
}
