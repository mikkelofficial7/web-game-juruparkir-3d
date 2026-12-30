// How somebody knocked over gets up again, as people do: head and shoulders first, then sitting
// with the hands on the ground behind, a hand to the head, forward over the feet into a low squat,
// hands on the knees, and a step forward into standing. Used for everybody (see Human.floor).

/** How high the hips are above the ground while lying on the back (units of the skeleton, about metres). */
export const FLAT = 0.13;

/**
 * Hips: height, how far forward of where they stood, and tilt (+ forward); chest and head bent on from there;
 * each foot (left, right): forward, ankle height, pitch; each arm (left, right): as in Human (- forward).
 */
type Pose = readonly number[];
const ANKLE = 0.08, STEP = -0.34;
const KEYS: ReadonlyArray<readonly [at: number, pose: Pose]> = [
  // Head and shoulders come off the ground, on the elbows; the knees come up.
  [0.17, [0.12, -0.86, -1.2, 0.35, 0.4, -0.2, ANKLE + 0.02, -0.5, -0.12, ANKLE + 0.02, -0.7, 0.55, 0, 0.35, -1.0, 0.55, 0, -0.35, -1.0]],
  // Sitting, leaning back on both hands.
  [0.36, [0.11, -0.8, -0.38, 0.3, 0.12, STEP, ANKLE, 0, STEP + 0.05, ANKLE, 0, 0.72, 0, 0.3, -0.16, 0.72, 0, -0.3, -0.16]],
  // A moment to come round: a hand to the head.
  [0.5, [0.11, -0.8, -0.16, 0.42, 0.34, STEP, ANKLE, 0, STEP + 0.05, ANKLE, 0, 0.62, 0, 0.32, -0.2, -1.25, 0.35, 0.3, -2.15]],
  // Forward over the feet, off the ground: one hand still pushing, the other on the knee.
  [0.68, [0.3, -0.62, 0.72, 0.42, -0.45, STEP, ANKLE + 0.02, 0.16, STEP + 0.05, ANKLE + 0.02, 0.16, -0.15, 0, 0.3, -0.25, -0.85, 0, 0, -0.7]],
  // Half up, both hands on the knees; the left foot steps forward.
  [0.84, [0.62, -0.38, 0.62, 0.32, -0.45, -0.14, ANKLE + 0.07, 0.2, STEP + 0.05, ANKLE + 0.01, 0.12, -0.72, 0, 0.06, -0.42, -0.72, 0, -0.06, -0.42]],
  // Nearly there: the right foot follows.
  [0.93, [0.79, -0.14, 0.3, 0.16, -0.2, 0, ANKLE, 0, -0.14, ANKLE + 0.07, 0.25, -0.3, 0, 0.1, -0.3, -0.3, 0, -0.1, -0.3]],
];

/** The pose at `u` (0 lying as in `down`, 1 standing as in `up`), without a halt at the poses in between. */
export function getUp(u: number, down: Pose, up: Pose): number[] {
  const keys = [[0, down], ...KEYS, [1, up]] as ReadonlyArray<readonly [number, Pose]>;
  let i = 1;
  while (i < keys.length - 1 && u > keys[i][0]) i++;
  const [t0, a] = keys[i - 1], [t1, b] = keys[i], d = t1 - t0, t = (u - t0) / d;
  /** Speed through key `k`: none where the way turns back, or at either end. */
  const slope = (k: number, j: number): number => {
    if (k < 1 || k > keys.length - 2) return 0;
    const [p, q, r] = [keys[k - 1], keys[k], keys[k + 1]], s0 = (q[1][j] - p[1][j]) / (q[0] - p[0]), s1 = (r[1][j] - q[1][j]) / (r[0] - q[0]);
    return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
  };
  const t2 = t * t, t3 = t2 * t;
  return a.map((v, j) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * d * slope(i - 1, j) + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * d * slope(i, j));
}
