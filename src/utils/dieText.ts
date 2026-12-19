/**
 * Lays text out inside the upward-pointing triangle of the die, the way the raised
 * letters sit on the classic toy: short lines near the apex, longer ones lower down.
 *
 * Pure and deterministic so it can be unit tested and used on every platform
 * (React Native's adjustsFontSizeToFit does not run on web).
 */
export type DieTextLayout = {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  /** Offset of the first line from the apex of the triangle, in px */
  top: number;
};

export type DieTextOptions = {
  /** Length of one side of the equilateral triangle, in px */
  side: number;
  maxFontSize?: number;
  minFontSize?: number;
  /** Average glyph width as a fraction of font size (condensed caps ~0.44) */
  glyphRatio?: number;
  maxLines?: number;
};

const SQRT3_2 = Math.sqrt(3) / 2;

export function layoutDieText(raw: string, opts: DieTextOptions): DieTextLayout {
  const { side, maxFontSize = 26, minFontSize = 9, glyphRatio = 0.44, maxLines = 5 } = opts;
  const text = raw.replace(/\s+/g, " ").trim().toUpperCase();
  const words = text.length ? text.split(" ") : [];
  const height = side * SQRT3_2;
  // Keep text clear of the slanted edges and the base.
  const inset = side * 0.09;

  for (let size = maxFontSize; size >= minFontSize; size -= 0.5) {
    const lineHeight = size * 1.08;
    const charW = size * glyphRatio;
    for (let count = 1; count <= maxLines; count++) {
      const blockH = count * lineHeight;
      // Centre the block on the triangle's centroid (2/3 of the way down), nudged
      // up a little so it never touches the base.
      const centroid = height * (2 / 3) - lineHeight * 0.1;
      const top = centroid - blockH / 2;
      if (top < height * 0.16 || top + blockH > height - inset * 0.6) continue;
      const capacities = Array.from({ length: count }, (_, i) => {
        const y = top + lineHeight * (i + 0.5);
        const width = (y / height) * side - inset * 2;
        return Math.max(0, Math.floor(width / charW));
      });
      const lines = wrap(words, capacities);
      if (lines) return { lines, fontSize: size, lineHeight, top };
    }
  }
  // Last resort: truncate onto the widest lines at the minimum size.
  const lh = minFontSize * 1.08;
  return { lines: [truncate(text, 18)], fontSize: minFontSize, lineHeight: lh, top: height * (2 / 3) - lh / 2 };
}

/** Greedy wrap into lines with per-line character capacities. Null if it doesn't fit. */
export function wrap(words: string[], capacities: number[]): string[] | null {
  if (words.length === 0) return [];
  const lines: string[] = [];
  let i = 0;
  for (const cap of capacities) {
    if (i >= words.length) break;
    let line = "";
    while (i < words.length) {
      const next = line ? `${line} ${words[i]}` : words[i];
      if (next.length <= cap) {
        line = next;
        i++;
      } else break;
    }
    if (!line) return null; // a single word is wider than this line
    lines.push(line);
  }
  return i >= words.length ? lines : null;
}

function truncate(s: string, n: number) {
  return s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`;
}
