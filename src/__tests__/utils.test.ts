import { heartHeight, layoutDieText, wrap } from "../utils/dieText";
import { heartPath, heartWidthAt } from "../utils/heart";
import { createReversalDetector, magnitude, thresholdForSensitivity } from "../utils/shake";
import { applyReminderOffset, isPast, quickDateOptions } from "../utils/time";
import { coinFlip, fiftyFifty, pickIdeasFromPool, shuffle } from "../utils/random";
import { THEMES, themeById, withAlpha } from "../theme/themes";
import type { Idea } from "../state/types";

describe("heart geometry", () => {
  it("is widest across the lobes and comes to a point at the bottom", () => {
    expect(heartWidthAt(0.3)).toBeCloseTo(1, 1);
    expect(heartWidthAt(0.3)).toBeGreaterThan(heartWidthAt(0.6));
    expect(heartWidthAt(0.6)).toBeGreaterThan(heartWidthAt(0.9));
    expect(heartWidthAt(1)).toBeCloseTo(0, 2);
  });

  it("builds a closed path that starts at the point and scales to the box", () => {
    const d = heartPath(200, 180);
    expect(d.startsWith("M100.00 176.00")).toBe(true);
    expect(d.endsWith("Z")).toBe(true);
    expect(d).toContain("200.00 56.00"); // right edge of the right lobe
  });

  it("keeps the heart's proportions", () => {
    expect(heartHeight(100)).toBe(90);
  });
});

describe("layoutDieText", () => {
  const width = 150;
  const height = heartHeight(width);

  it("upper-cases and wraps a typical idea into the heart", () => {
    const out = layoutDieText("Bike at the Trail and Rate the Playlist", { width });
    expect(out.lines.join(" ")).toBe("BIKE AT THE TRAIL AND RATE THE PLAYLIST");
    expect(out.lines.length).toBeGreaterThan(1);
  });

  it("keeps every line inside the heart's width at that height", () => {
    const glyphRatio = 0.44;
    const out = layoutDieText("Swim at the Trail then Cold Plunge (Optional)", { width, glyphRatio });
    out.lines.forEach((line, i) => {
      const y0 = (out.top + out.lineHeight * i) / height;
      const y1 = (out.top + out.lineHeight * (i + 1)) / height;
      const available = Math.min(heartWidthAt(y0), heartWidthAt(y1)) * width;
      expect(line.length * out.fontSize * glyphRatio).toBeLessThanOrEqual(available);
    });
    // Below the dip between the lobes, and clear of the point.
    expect(out.top).toBeGreaterThanOrEqual(height * 0.2);
    expect(out.top + out.lines.length * out.lineHeight).toBeLessThanOrEqual(height * 0.8);
  });

  it("uses larger type for short answers than for long ones", () => {
    const short = layoutDieText("Yes", { width });
    const long = layoutDieText("Picnic at the botanical garden with homemade sandwiches", { width });
    expect(short.fontSize).toBeGreaterThan(long.fontSize);
  });

  it("puts the longest lines where the heart is wide, not near its point", () => {
    const out = layoutDieText("one two three four five six seven eight nine ten", { width, maxFontSize: 14 });
    const lengths = out.lines.map((l) => l.length);
    expect(lengths[lengths.length - 1]).toBeLessThanOrEqual(Math.max(...lengths));
    expect(out.lines.length).toBeGreaterThan(2);
  });

  it("truncates a single word that can never fit", () => {
    const out = layoutDieText("Supercalifragilisticexpialidocious", { width: 50 });
    expect(out.lines).toHaveLength(1);
    expect(out.lines[0].endsWith("…")).toBe(true);
  });

  it("handles empty text", () => {
    expect(layoutDieText("   ", { width }).lines).toEqual([]);
  });

  it("wrap returns null when words overflow the capacities", () => {
    expect(wrap(["HELLO", "WORLD"], [5, 5])).toEqual(["HELLO", "WORLD"]);
    expect(wrap(["HELLO", "WORLD"], [5])).toBeNull();
    expect(wrap(["HELLO"], [3])).toBeNull();
  });
});

describe("shake", () => {
  it("computes magnitude", () => {
    expect(magnitude(3, 4, 0)).toBe(5);
  });

  it("maps sensitivity to a lower threshold as it rises, clamping out-of-range values", () => {
    expect(thresholdForSensitivity(1)).toBeGreaterThan(thresholdForSensitivity(5));
    expect(thresholdForSensitivity(0)).toBe(thresholdForSensitivity(1));
    expect(thresholdForSensitivity(9)).toBe(thresholdForSensitivity(5));
  });

  it("detects a finger shake after three sharp reversals inside the window", () => {
    const d = createReversalDetector({ minTravel: 10, reversals: 3, windowMs: 1000 });
    d.reset(0);
    expect(d.push(20, 0)).toBe(false); // right
    expect(d.push(0, 100)).toBe(false); // left: 1
    expect(d.push(20, 200)).toBe(false); // right: 2
    expect(d.push(0, 300)).toBe(true); // left: 3
  });

  it("ignores slow or tiny wiggles", () => {
    const d = createReversalDetector({ minTravel: 10, reversals: 3, windowMs: 500 });
    d.reset(0);
    expect(d.push(5, 0)).toBe(false);
    expect(d.push(20, 0)).toBe(false);
    expect(d.push(0, 600)).toBe(false);
    expect(d.push(20, 1200)).toBe(false);
    expect(d.push(0, 1800)).toBe(false);
  });
});

describe("time", () => {
  it("applies reminder offsets", () => {
    const at = "2026-06-10T20:00:00.000Z";
    expect(applyReminderOffset(at, "none")).toBe(at);
    expect(applyReminderOffset(at, "1h")).toBe("2026-06-10T19:00:00.000Z");
    expect(applyReminderOffset(at, "3h")).toBe("2026-06-10T17:00:00.000Z");
    expect(applyReminderOffset(at, "1d")).toBe("2026-06-09T20:00:00.000Z");
  });

  it("isPast compares against the supplied clock", () => {
    expect(isPast("2026-01-01T00:00:00Z", Date.parse("2026-01-02T00:00:00Z"))).toBe(true);
    expect(isPast("2026-01-03T00:00:00Z", Date.parse("2026-01-02T00:00:00Z"))).toBe(false);
  });

  it("offers tonight, tomorrow and the weekend on a Wednesday afternoon", () => {
    const wed = new Date(2026, 5, 10, 15, 0); // Wed 10 June 2026, 3 PM local
    const opts = quickDateOptions(wed);
    expect(opts.map((o) => o.id)).toEqual(["tonight", "tomorrow", "friday", "saturday", "nextWeek"]);
    expect(opts[0].date.getHours()).toBe(19);
    expect(opts[2].date.getDay()).toBe(5);
    expect(opts[3].date.getDay()).toBe(6);
  });

  it("drops tonight late in the evening and never duplicates tomorrow or next week", () => {
    const fri = new Date(2026, 5, 12, 22, 30); // Friday 10:30 PM
    const ids = quickDateOptions(fri).map((o) => o.id);
    expect(ids).not.toContain("tonight");
    expect(ids).not.toContain("friday"); // would be the same day as "In a week"
    expect(ids).not.toContain("saturday"); // that's "Tomorrow"
    expect(ids).toEqual(["tomorrow", "nextWeek"]);
  });
});

describe("random", () => {
  const ideas: Idea[] = ["a", "b", "c"].map((id) => ({ id, title: id, category: "Active", isCustom: false }));
  const seq = (...vals: number[]) => {
    let i = 0;
    return () => vals[i++ % vals.length];
  };

  it("shuffle keeps every element", () => {
    expect(
      shuffle(ideas, seq(0.1, 0.9))
        .map((i) => i.id)
        .sort(),
    ).toEqual(["a", "b", "c"]);
  });

  it("picks distinct ideas", () => {
    const two = pickIdeasFromPool(ideas, 2, seq(0.5, 0.2));
    expect(two).toHaveLength(2);
    expect(two[0].id).not.toBe(two[1].id);
  });

  it("coin and fifty-fifty follow the generator", () => {
    expect(coinFlip(() => 0.1)).toBe("heads");
    expect(coinFlip(() => 0.9)).toBe("tails");
    expect(fiftyFifty("x", "y", () => 0.7)).toBe("y");
  });
});

describe("themes", () => {
  it("has six liquids with unique ids, so 'Spectrum' stays reachable", () => {
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(6);
  });

  it("falls back to Classic for unknown ids", () => {
    expect(themeById("nope").id).toBe("classic");
  });

  it("converts hex to rgba", () => {
    expect(withAlpha("#3D7BFF", 0.5)).toBe("rgba(61,123,255,0.5)");
    expect(withAlpha("#fff", 2)).toBe("rgba(255,255,255,1)");
  });
});
