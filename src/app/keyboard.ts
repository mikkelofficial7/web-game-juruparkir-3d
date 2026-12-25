// The game is played with a keyboard. Browsers do not say whether one is
// attached, so phones and tablets are told apart by how they are pointed at,
// and pressing a real key on one (a tablet with a keyboard) opens the game.

const SEEN = 'pas.keyboard';

function touchOnly(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  if (nav.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent)) return true;
  // iPads present themselves as a Mac; a laptop with a touch screen still has a fine pointer.
  return nav.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches;
}

/** Resolves at once on a computer; elsewhere shows the notice until a real key is pressed. */
export function keyboardReady(): Promise<void> {
  let seen = false;
  try {
    seen = sessionStorage.getItem(SEEN) === '1'; // a refresh does not ask again
  } catch { /* private mode */ }
  if (seen || !touchOnly()) return Promise.resolve();
  const screen = document.getElementById('screen-nokeyboard')!;
  screen.classList.remove('hidden');
  return new Promise((resolve) => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.code || e.code === 'Unidentified' || /^(Audio|Volume|Media|Power|Browser)/.test(e.code)) return; // on-screen keys and phone buttons
      window.removeEventListener('keydown', onKey);
      screen.classList.add('hidden');
      try {
        sessionStorage.setItem(SEEN, '1');
      } catch { /* private mode */ }
      resolve();
    };
    window.addEventListener('keydown', onKey);
  });
}
