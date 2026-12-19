/** Shake detection based on acceleration magnitude (in g). Sensitivity 1..5, higher is more sensitive. */
export function magnitude(x: number, y: number, z: number) {
  return Math.sqrt(x * x + y * y + z * z);
}

const THRESHOLDS = { 1: 2.3, 2: 2.0, 3: 1.7, 4: 1.45, 5: 1.25 } as const;

export function thresholdForSensitivity(sensitivity: number) {
  const s = Math.round(Math.max(1, Math.min(5, sensitivity))) as 1 | 2 | 3 | 4 | 5;
  return THRESHOLDS[s];
}

/**
 * Counts direction changes in a drag so a "finger shake" on the ball can roll it.
 * Feed it horizontal positions; it reports true once enough sharp reversals happen
 * inside the time window.
 */
export function createReversalDetector({ minTravel = 18, reversals = 3, windowMs = 1200 } = {}) {
  let anchor = 0;
  let dir = 0;
  let hits: number[] = [];
  return {
    reset(x = 0) {
      anchor = x;
      dir = 0;
      hits = [];
    },
    push(x: number, t: number): boolean {
      const delta = x - anchor;
      if (Math.abs(delta) < minTravel) return false;
      const nextDir = Math.sign(delta);
      if (dir !== 0 && nextDir !== dir) hits.push(t);
      dir = nextDir;
      anchor = x;
      hits = hits.filter((h) => t - h <= windowMs);
      if (hits.length >= reversals) {
        hits = [];
        return true;
      }
      return false;
    },
  };
}
