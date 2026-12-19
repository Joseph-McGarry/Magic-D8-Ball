export const CATEGORIES = [
  "Active",
  "Adventurous",
  "Artsy",
  "Creative",
  "Romantic",
  "Food & Drink",
  "Cozy / Stay-In",
  "Games & Competition",
  "Outdoors / Nature",
  "Culture & Events",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Ionicons glyph for each category, plus the "Custom" bucket for your own ideas. */
export const CATEGORY_ICONS: Record<string, string> = {
  Active: "bicycle",
  Adventurous: "compass",
  Artsy: "color-palette",
  Creative: "bulb",
  Romantic: "heart",
  "Food & Drink": "restaurant",
  "Cozy / Stay-In": "home",
  "Games & Competition": "game-controller",
  "Outdoors / Nature": "leaf",
  "Culture & Events": "ticket",
  Custom: "create",
};

export const categoryIcon = (category: string) => CATEGORY_ICONS[category] ?? "sparkles";
