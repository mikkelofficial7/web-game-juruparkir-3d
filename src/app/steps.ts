// Long work cut into steps, so it can be spread over many frames.

export type Steps<T = void> = Generator<undefined, T>;

/** Run to the end in one go. */
export function finish<T>(g: Steps<T>): T {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** Run until the clock passes `until` (performance.now); true when all of it is done. */
export function advance(g: Steps<unknown>, until: number): boolean {
  do if (g.next().done) return true;
  while (performance.now() < until);
  return false;
}
