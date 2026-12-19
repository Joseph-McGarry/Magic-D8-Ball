/**
 * Core palette, sampled from photos of the classic toy:
 * - the shell is near-pure black with a cool, slightly blue-white specular highlight (#E4E4FC)
 * - the "8" disc is a cool pearl white (#F0F0FC)
 * - the liquid reads as a black-navy (#00000C to #0C0C18)
 * - the die ranges from a deep ultramarine seen through the liquid (#0C189C)
 *   to an electric blue where it presses against the window (#0C7CFC)
 */
export const palette = {
  void: "#000000",
  obsidian: "#050507",
  ink: "#0B0B10",
  graphite: "#14141B",
  shell: "#1D1D26",
  steel: "#2A2A35",
  pearl: "#F0F0FC",
  highlight: "#E4E4FC",
  text: "#F4F4FB",
  mist: "rgba(228,228,252,0.68)",
  faint: "rgba(228,228,252,0.42)",
  ghost: "rgba(228,228,252,0.16)",
  hairline: "rgba(228,228,252,0.10)",
  glass: "rgba(20,20,27,0.72)",
  danger: "#FF5A6A",
  success: "#3DDC97",
} as const;

export const radii = { sm: 10, md: 16, lg: 22, xl: 30, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const fonts = {
  /** UI font */
  regular: "SpaceGrotesk_400Regular",
  medium: "SpaceGrotesk_500Medium",
  semibold: "SpaceGrotesk_600SemiBold",
  bold: "SpaceGrotesk_700Bold",
  /** The die's raised, condensed capitals */
  die: "BarlowCondensed_600SemiBold",
  dieBold: "BarlowCondensed_700Bold",
} as const;
