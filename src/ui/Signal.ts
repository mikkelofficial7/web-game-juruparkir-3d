// Phones and tablets: the internet connection as three bars beside the target
// card. Green is good, orange is slow, red is very slow or no connection.

import { onLanguage, t } from '../i18n';

const EVERY = 10_000; // ms between two checks
const SLOW = 400; // ms for an answer: from here on two bars
const BAD = 1500; // from here on one

export function signalMeter(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'hud-card signal';
  el.setAttribute('role', 'img');
  el.innerHTML = '<i></i><i></i><i></i>';

  let bars = 3;
  const describe = () => el.setAttribute('aria-label', t(bars === 3 ? 'Sinyal internet bagus' : bars === 2 ? 'Sinyal internet lambat' : 'Sinyal internet buruk atau putus'));
  const show = (n: number) => {
    bars = n;
    el.dataset.bars = String(n);
    describe();
  };

  // A small request that no cache answers: the service worker leaves HEAD alone.
  const check = async () => {
    if (!navigator.onLine) return show(1);
    const from = performance.now();
    try {
      await fetch('./?ping', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout?.(5000) });
      const took = performance.now() - from;
      show(took < SLOW ? 3 : took < BAD ? 2 : 1);
    } catch {
      show(1);
    }
  };

  show(navigator.onLine ? 3 : 1);
  onLanguage(describe);
  addEventListener('online', () => void check());
  addEventListener('offline', () => show(1));
  setInterval(() => !document.hidden && void check(), EVERY);
  void check();
  return el;
}
