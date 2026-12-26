// The game is played with a keyboard on a computer. Phones are turned away, also
// when their browser asks for the "desktop site" and so claims to be a computer.
// Tablets see the same notice, but browsers do not say whether a keyboard is
// attached, so pressing a real key on one opens the game.

const SEEN = 'pas.keyboard';

/** What the browser gives away about the device; `desktop site` only changes the first three. */
export interface DeviceSigns {
  userAgent: string;
  uaMobile: boolean;
  platform: string;
  touchPoints: number;
  /** `window.orientation` exists: only browsers on phones and tablets have it. */
  hasOrientation: boolean;
  /** The main way of pointing is a finger. */
  coarse: boolean;
  /** Some mouse, trackpad or pen is there. */
  anyFine: boolean;
  /** Shortest side of the whole screen in CSS pixels (not of the window). */
  screenSide: number;
}

export type Device = 'computer' | 'tablet' | 'phone';

export function deviceOf(d: DeviceSigns): Device {
  const mobile = d.uaMobile || /Android|iPhone|iPad|iPod|Mobile/i.test(d.userAgent)
    || d.hasOrientation
    // Touch on a "Mac" is an iPhone or iPad: no Mac has a touch screen.
    || (d.touchPoints > 1 && /^(Mac|iP)/.test(d.platform))
    // A laptop with a touch screen still points with its trackpad first.
    || (d.touchPoints > 0 && (d.coarse || !d.anyFine));
  if (!mobile) return 'computer';
  return /iPhone|iPod/.test(d.userAgent) || d.screenSide < 600 ? 'phone' : 'tablet';
}

function thisDevice(): Device {
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  return deviceOf({
    userAgent: nav.userAgent,
    uaMobile: !!nav.userAgentData?.mobile,
    platform: nav.platform ?? '',
    touchPoints: nav.maxTouchPoints ?? 0,
    hasOrientation: 'orientation' in window,
    coarse: matchMedia('(pointer: coarse)').matches,
    anyFine: matchMedia('(any-pointer: fine)').matches,
    screenSide: Math.min(screen.width, screen.height),
  });
}

/** Resolves at once on a computer; a tablet waits for a real key; on a phone it never does. */
export function keyboardReady(): Promise<void> {
  const device = thisDevice();
  if (device === 'computer') return Promise.resolve();
  let seen = false;
  try {
    seen = sessionStorage.getItem(SEEN) === '1'; // a refresh does not ask again
  } catch { /* private mode */ }
  if (seen && device === 'tablet') return Promise.resolve();
  const notice = document.getElementById('screen-nokeyboard')!;
  notice.classList.remove('hidden');
  if (device === 'phone') {
    document.getElementById('nokeyboard-title')!.textContent = 'Nggak bisa dimainkan di HP';
    document.getElementById('nokeyboard-text')!.textContent = 'Mode situs desktop juga nggak bisa. Buka halaman ini di laptop atau komputer.';
    document.getElementById('nokeyboard-key')!.remove();
    return new Promise(() => {});
  }
  return new Promise((resolve) => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.code || e.code === 'Unidentified' || /^(Audio|Volume|Media|Power|Browser)/.test(e.code)) return; // on-screen keys and phone buttons
      window.removeEventListener('keydown', onKey);
      notice.classList.add('hidden');
      try {
        sessionStorage.setItem(SEEN, '1');
      } catch { /* private mode */ }
      resolve();
    };
    window.addEventListener('keydown', onKey);
  });
}
