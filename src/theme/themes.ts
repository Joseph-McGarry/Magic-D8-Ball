export type ThemeId = "classic" | "dateNight" | "ultraviolet" | "absinthe" | "amberHour" | "noir";

export type ThemeTokens = {
  id: ThemeId;
  name: string;
  tagline: string;
  /** Liquid inside the window, from the darkest edge to the middle */
  liquid: [string, string];
  /** The floating die, from the face seen through liquid to the face pressed on the glass */
  die: [string, string];
  /** Accent used for glows, active states and primary actions */
  glow: string;
  /** Text and icons placed on top of `glow` */
  onGlow: string;
};

export const THEMES: ThemeTokens[] = [
  {
    id: "classic",
    name: "Classic",
    tagline: "The original ultramarine",
    liquid: ["#00000C", "#08103A"],
    die: ["#0C189C", "#1478FC"],
    glow: "#3D7BFF",
    onGlow: "#FFFFFF",
  },
  {
    id: "dateNight",
    name: "Date Night",
    tagline: "A nod to the pink date ball",
    liquid: ["#0C0007", "#2A0619"],
    die: ["#8A0F4D", "#FF4D9A"],
    glow: "#FF5FA8",
    onGlow: "#FFFFFF",
  },
  {
    id: "ultraviolet",
    name: "Ultraviolet",
    tagline: "Blacklight séance",
    liquid: ["#05000F", "#170736"],
    die: ["#3A0CA3", "#8B5CFF"],
    glow: "#9D6BFF",
    onGlow: "#FFFFFF",
  },
  {
    id: "absinthe",
    name: "Absinthe",
    tagline: "Green fairy fortune",
    liquid: ["#000905", "#03251A"],
    die: ["#04704A", "#20E3A0"],
    glow: "#2BF0AE",
    onGlow: "#03140D",
  },
  {
    id: "amberHour",
    name: "Amber Hour",
    tagline: "Candlelit and warm",
    liquid: ["#0A0400", "#2A1400"],
    die: ["#9A4A00", "#FFB020"],
    glow: "#FFB648",
    onGlow: "#1A0E00",
  },
  {
    id: "noir",
    name: "Noir",
    tagline: "Black, white and mystery",
    liquid: ["#020203", "#121218"],
    die: ["#3A3A46", "#D9D9E6"],
    glow: "#E4E4FC",
    onGlow: "#0B0B10",
  },
];

export const DEFAULT_THEME_ID: ThemeId = "classic";

export const isThemeId = (id: unknown): id is ThemeId => THEMES.some((t) => t.id === id);

export const themeById = (id: string | undefined): ThemeTokens => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** Themes from versions before the redesign, mapped to their closest new liquid. */
export const LEGACY_THEME_MAP: Record<string, ThemeId> = {
  neonViolet: "ultraviolet",
  neonCyan: "classic",
  neonMagenta: "dateNight",
  neonLime: "absinthe",
  neonSunset: "amberHour",
  neonMono: "noir",
};

/** Adds alpha to a #RRGGBB colour. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r},${g},${b},${a})`;
}
