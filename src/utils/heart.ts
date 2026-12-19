/**
 * Geometry for the heart-shaped die. One source of truth for both drawing the
 * heart and fitting text inside it.
 *
 * The heart is defined in a 100 × 90 box: two round lobes on top, a soft point at the bottom.
 */
export const HEART_BOX = { w: 100, h: 90 } as const;

type Pt = [number, number];
type Cubic = [Pt, Pt, Pt, Pt];

// Right half, top to bottom. The left half mirrors it around x = 50.
const RIGHT_LOBE: Cubic = [
  [50, 16],
  [54, 7],
  [62, 0],
  [73, 0],
];
const RIGHT_SHOULDER: Cubic = [
  [73, 0],
  [88, 0],
  [100, 12],
  [100, 28],
];
const RIGHT_SIDE: Cubic = [
  [100, 28],
  [100, 48],
  [80, 66],
  [50, 88],
];

const mirror = ([x, y]: Pt): Pt => [100 - x, y];

/** SVG path for a heart filling a `w` × `h` box. */
export function heartPath(w: number, h: number): string {
  const sx = w / HEART_BOX.w;
  const sy = h / HEART_BOX.h;
  const p = ([x, y]: Pt) => `${(x * sx).toFixed(2)} ${(y * sy).toFixed(2)}`;
  const c = (seg: Cubic) => `C${p(seg[1])} ${p(seg[2])} ${p(seg[3])}`;
  const rev = (seg: Cubic): Cubic => [seg[3], seg[2], seg[1], seg[0]];
  const m = (seg: Cubic): Cubic => seg.map(mirror) as Cubic;
  // Start at the bottom point, go up the left side, over both lobes, and back down.
  return [
    `M${p(RIGHT_SIDE[3])}`,
    c(rev(m(RIGHT_SIDE))),
    c(rev(m(RIGHT_SHOULDER))),
    c(rev(m(RIGHT_LOBE))),
    c(RIGHT_LOBE),
    c(RIGHT_SHOULDER),
    c(RIGHT_SIDE),
    "Z",
  ].join(" ");
}

function sample(seg: Cubic, steps = 48): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    out.push([
      k[0] * seg[0][0] + k[1] * seg[1][0] + k[2] * seg[2][0] + k[3] * seg[3][0],
      k[0] * seg[0][1] + k[1] * seg[1][1] + k[2] * seg[2][1] + k[3] * seg[3][1],
    ]);
  }
  return out;
}

// The outer edge of the right half, ordered by y (both segments run downward).
const OUTER_EDGE: Pt[] = [...sample(RIGHT_SHOULDER), ...sample(RIGHT_SIDE).slice(1)];

/**
 * Full width of the heart at height `y` (0 at the top, 1 at the point), as a
 * fraction of the heart's width. Measured on the outer edge, so it ignores the
 * dip between the lobes; text should stay below that dip (y ≳ 0.2).
 */
export function heartWidthAt(y: number): number {
  const yy = Math.max(0, Math.min(1, y)) * HEART_BOX.h;
  for (let i = 1; i < OUTER_EDGE.length; i++) {
    const [x0, y0] = OUTER_EDGE[i - 1];
    const [x1, y1] = OUTER_EDGE[i];
    if (yy >= y0 && yy <= y1) {
      const t = y1 === y0 ? 0 : (yy - y0) / (y1 - y0);
      const x = x0 + (x1 - x0) * t;
      return ((x - 50) * 2) / HEART_BOX.w;
    }
  }
  return 0;
}
