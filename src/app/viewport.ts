// The game needs a window that is at least as wide as it is high, and not tiny.

export type Fit = 'ok' | 'tall' | 'small';

export function fitOf(w: number, h: number): Fit {
  if (w < h) return 'tall';
  return w < 640 || h < 480 ? 'small' : 'ok';
}

/** Show or hide the notice for the current window; true when the game can be played in it. */
export function checkWindow(): boolean {
  const fit = fitOf(window.innerWidth, window.innerHeight);
  document.getElementById('screen-toosmall')!.classList.toggle('hidden', fit === 'ok');
  if (fit !== 'ok') {
    document.getElementById('toosmall-title')!.textContent = fit === 'tall' ? 'Layar kurang lebar' : 'Layar terlalu kecil';
    document.getElementById('toosmall-text')!.textContent = fit === 'tall'
      ? 'Lebar layar harus sama atau lebih dari tingginya. Lebarkan jendela browser, atau putar layarnya.'
      : 'Perbesar jendela browser dulu, minimal 640×480.';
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
