// What the game is played on. Phones and tablets get the touch controls, also
// when their browser asks for the "desktop site" and so claims to be a computer.
// Computers, small laptops included, keep keyboard and mouse.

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

/** Played with fingers: on-screen buttons, landscape only. */
export const TOUCH = typeof window !== 'undefined' && thisDevice() !== 'computer';

/** A Mac with Apple's own chip. Browsers only tell by the name of the graphics chip (Safari: "Apple GPU"). */
export function appleMac(): boolean {
  if (TOUCH || typeof document === 'undefined' || !/^Mac/.test(navigator.platform ?? '')) return false;
  const gl = document.createElement('canvas').getContext('webgl');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return /Apple (M\d|GPU)/.test(name);
}

/**
 * Opened from its icon on the home screen instead of in a browser. Read once at
 * the start: filling the screen from a browser tab looks the same later on.
 */
export const INSTALLED = TOUCH && (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches
  || (navigator as { standalone?: boolean }).standalone === true);

/** The page was refreshed (or come back to), not opened anew. */
export const RELOADED = (() => {
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return nav?.type === 'reload' || nav?.type === 'back_forward';
  } catch {
    return false;
  }
})();
