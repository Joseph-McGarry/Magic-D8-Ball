import type { Idea } from "../state/types";

export type Rng = () => number;

export function shuffle<T>(arr: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Picks `count` distinct ideas. Callers make sure the pool is large enough. */
export function pickIdeasFromPool(pool: readonly Idea[], count: 1 | 2, rng: Rng = Math.random): Idea[] {
  const shuffled = shuffle(pool, rng);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export function coinFlip(rng: Rng = Math.random): "heads" | "tails" {
  return rng() < 0.5 ? "heads" : "tails";
}

export function fiftyFifty<T>(a: T, b: T, rng: Rng = Math.random): T {
  return rng() < 0.5 ? a : b;
}
