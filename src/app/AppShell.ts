/// <reference types="vite/client" />
// What makes the game feel like an app on phones and tablets: installing it on
// the home screen, playing offline, full screen in landscape, the back button
// and a screen that stays on. Computers use none of this.

import { t } from '../i18n';
import { INSTALLED, TOUCH } from './device';

// --- Installing ---------------------------------------------------------

/** Chrome's own install question, held until the player asks for it. */
interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let asked: InstallEvent | null = null;
let onInstallable: (() => void) | null = null;

/** `ask`: the browser can do it; `steps`: Safari, where the player does it from the share menu. */
export function installWay(): 'ask' | 'steps' | null {
  if (!TOUCH || INSTALLED) return null;
  if (asked) return 'ask';
  // A "Mac" with a touch screen is an iPad.
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/^Mac/.test(navigator.platform) && !/Android/.test(navigator.userAgent)) ? 'steps' : null;
}

/** Calls back now and whenever the answer of `installWay` changes. */
export function watchInstall(f: () => void): void {
  onInstallable = f;
  f();
}

export async function install(): Promise<void> {
  const e = asked;
  asked = null; // the question can be used once
  await e?.prompt();
  onInstallable?.();
}

// --- Offline play and new versions --------------------------------------

async function registerWorker(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  try {
    const reg = await sw.register('./sw.js');
    const storeAll = async () => (await sw.ready).active?.postMessage('store-all');
    sw.addEventListener('message', (e) => e.data === 'stored' && toast(t('Siap dimainkan tanpa internet')));
    window.addEventListener('appinstalled', () => void storeAll());
    if (INSTALLED) {
      void navigator.storage?.persist?.().catch(() => {});
      // Later, so the street being opened gets the connection first.
      const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
      if (!saver) setTimeout(() => void storeAll(), 15_000);
    }
    // The page opens from the copy kept on the phone, so a new version is looked for at every opening and
    // return. It takes over on the main menu with no popup open, never during a game: the outdated files
    // are deleted (sw.js, 'activate') and the menu opens again from the new ones.
    let updating = false;
    sw.addEventListener('controllerchange', () => updating && location.reload());
    const takeOver = () => {
      if (updating || !reg.waiting || !idle()) return;
      updating = true;
      reg.waiting.postMessage('update');
    };
    setInterval(takeOver, 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) takeOver();
      else void reg.update().catch(() => {});
    });
  } catch (err) {
    console.warn('[app] tanpa mode offline', err);
  }
}

let idle = () => false;
/** Tell when nothing would be lost by loading the page again. */
export function whenIdle(f: () => boolean): void {
  idle = f;
}

// --- Full screen --------------------------------------------------------

type Lockable = ScreenOrientation & { lock?: (o: 'landscape') => Promise<void> };

/** Android browsers: they can hide their bars and turn the screen themselves. */
export function canFillScreen(): boolean {
  return TOUCH && !INSTALLED && document.fullscreenEnabled && !!(screen.orientation as Lockable | undefined)?.lock;
}

/** Only for the button that turns the screen (viewport.ts): play itself stays in the browser window. Only works straight from a tap. */
export async function fillScreen(): Promise<void> {
  if (!canFillScreen()) return;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as Lockable).lock!('landscape');
  } catch {
    /* refused: it plays in the browser window as well */
  }
}

// --- Screen stays on ----------------------------------------------------

let wake: WakeLockSentinel | null = null;
let wakeAfter = 0; // do not ask again before (also while an answer is under way)

/** Called every frame; only acts on a change. */
export function keepAwake(on: boolean): void {
  if (!on) {
    void wake?.release().catch(() => {});
    wake = null;
    return;
  }
  if (wake || performance.now() < wakeAfter || !navigator.wakeLock || document.hidden) return;
  wakeAfter = performance.now() + 30_000; // refused in battery saver
  navigator.wakeLock.request('screen').then((w) => {
    wake = w;
    w.addEventListener('release', () => {
      if (wake === w) wake = null; // the system takes it back when the game is out of sight
      wakeAfter = 0;
    });
  }, () => {});
}

// --- Back button --------------------------------------------------------

/**
 * The phone's back button or gesture first goes to the game: `handle` closes a
 * popup or pauses and returns true. Otherwise a second press leaves, as in any app.
 */
export function onBack(handle: () => boolean): void {
  const guarded = () => !!(history.state as { guard?: boolean } | null)?.guard;
  const guard = () => {
    if (!guarded()) history.pushState({ guard: true }, '');
  };
  // Browsers only respect a history entry made after a tap.
  window.addEventListener('click', guard, true);
  window.addEventListener('popstate', () => {
    if (guarded()) return; // forward
    if (handle()) guard();
    else toast(t('Tekan sekali lagi buat keluar'));
  });
}

// --- A short message at the bottom --------------------------------------

let toastTimer = 0;
export function toast(text: string): void {
  let el = document.getElementById('app-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'app-toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('on'), 2500);
}

/** Everything that does not wait for the game itself. */
export function setupShell(): void {
  if (!TOUCH) return;
  const link = document.createElement('link');
  link.rel = 'manifest';
  link.href = './manifest.webmanifest';
  document.head.append(link);
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    asked = e as InstallEvent;
    onInstallable?.();
  });
  window.addEventListener('appinstalled', () => {
    asked = null;
    onInstallable?.();
  });
  document.addEventListener('gesturestart', (e) => e.preventDefault()); // Safari would zoom the page
  void registerWorker();
}
