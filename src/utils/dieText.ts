/**
 * Lays text out inside the heart-shaped die, the way raised letters sit on the
 * classic toy's die: centred, upper-case, as large as the shape allows, with
 * longer lines where the heart is wide and shorter ones toward its point.
 *
 * Pure and deterministic so it can be unit tested and used on every platform
 * (React Native's adjustsFontSizeToFit does not run on web).
 */
import { HEART_BOX, heartWidthAt } from "./heart";

export type DieTextLayout = {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  /** Offset of the first line from the top of the heart, in px */
  top: number;
};

export type DieTextOptions = {
  /** Width of the heart, in px (its height follows the heart's proportions) */
  width: number;
  maxFontSize?: number;
  minFontSize?: number;
  /** Average glyph width as a fraction of font size (condensed caps ~0.44) */
  glyphRatio?: number;
  maxLines?: number;
};

/** Height of the heart for a given width. */
export const heartHeight = (width: number) => (width * HEART_BOX.h) / HEART_BOX.w;

// Where text may sit, as fractions of the heart's height: below the dip between
// the lobes, and clear of the narrow point.
const TEXT_TOP = 0.2;
const TEXT_BOTTOM = 0.8;
// Optical centre of the heart sits above its geometric middle.
const TEXT_CENTER = 0.44;

export function layoutDieText(raw: string, opts: DieTextOptions): DieTextLayout {
  const { width, maxFontSize = 26, minFontSize = 9, glyphRatio = 0.44, maxLines = 5 } = opts;
  const height = heartHeight(width);
  const text = raw.replace(/\s+/g, " ").trim().toUpperCase();
  const words = text.length ? text.split(" ") : [];
  const inset = width * 0.08;

  for (let size = maxFontSize; size >= minFontSize; size -= 0.5) {
    const lineHeight = size * 1.08;
    const charW = size * glyphRatio;
    for (let count = 1; count <= maxLines; count++) {
      const blockH = count * lineHeight;
      const top = height * TEXT_CENTER - blockH / 2;
      if (top < height * TEXT_TOP || top + blockH > height * TEXT_BOTTOM) continue;
      const capacities = Array.from({ length: count }, (_, i) => {
        // The tightest point of each line is its top or bottom edge, whichever is narrower.
        const y0 = (top + lineHeight * i) / height;
        const y1 = (top + lineHeight * (i + 1)) / height;
        const lineWidth = Math.min(heartWidthAt(y0), heartWidthAt(y1)) * width - inset * 2;
        return Math.max(0, Math.floor(lineWidth / charW));
      });
      const lines = wrap(words, capacities);
      if (lines) return { lines, fontSize: size, lineHeight, top };
    }
  }
  // Last resort: truncate onto one line at the minimum size.
  const lh = minFontSize * 1.08;
  return { lines: [truncate(text, 16)], fontSize: minFontSize, lineHeight: lh, top: height * TEXT_CENTER - lh / 2 };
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
