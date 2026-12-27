// The game needs a window that is at least as wide as it is high, and not tiny.
// A phone or tablet only has to be held sideways (landscape).

import { t } from '../i18n';
import { canFillScreen, fillScreen } from './AppShell';
import { TOUCH } from './device';

export type Fit = 'ok' | 'tall' | 'small';

export function fitOf(w: number, h: number, touch = false): Fit {
  if (w < h) return 'tall';
  if (touch) return 'ok'; // the on-screen keyboard may leave very little height for a moment
  return w < 640 || h < 480 ? 'small' : 'ok';
}

/** Show or hide the notice for the current window; true when the game can be played in it. */
export function checkWindow(): boolean {
  const fit = fitOf(window.innerWidth, window.innerHeight, TOUCH);
  document.getElementById('screen-toosmall')!.classList.toggle('hidden', fit === 'ok');
  if (fit !== 'ok' && TOUCH) {
    document.getElementById('toosmall-title')!.textContent = t('Miringkan layarnya');
    document.getElementById('toosmall-text')!.textContent = t('Game ini dimainkan dengan layar mendatar (landscape). Putar HP atau tablet kamu.');
    const turn = document.getElementById('btn-turn')!;
    turn.classList.toggle('hidden', !canFillScreen());
    turn.onclick = () => void fillScreen();
  } else if (fit !== 'ok') {
    document.getElementById('toosmall-title')!.textContent = t(fit === 'tall' ? 'Layar kurang lebar' : 'Layar terlalu kecil');
    document.getElementById('toosmall-text')!.textContent = t(fit === 'tall'
      ? 'Lebar layar harus sama atau lebih dari tingginya. Lebarkan jendela browser, atau putar layarnya.'
      : 'Perbesar jendela browser dulu, minimal 640×480.');
  }
  return fit === 'ok';
}

/** Resolves once the window is wide enough; until then nothing of the game is fetched. */
export function windowReady(): Promise<void> {
  if (checkWindow()) return Promise.resolve();
  return new Promise((resolve) => {
    const onResize = () => {
      if (!checkWindow()) return;
      window.removeEventListener('resize', onResize);
      resolve();
    };
    window.addEventListener('resize', onResize);
  });
}
