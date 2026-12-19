import { DEFAULT_THEME_ID, LEGACY_THEME_MAP, isThemeId, type ThemeId } from "../theme/themes";

export const STORAGE_KEY = "magic-d8ball-appstate-v1";
/** Bump when the persisted shape changes, and add a step to `migratePersistedState`. */
export const STORAGE_VERSION = 3;

type AnyState = Record<string, any>;

/**
 * Upgrades data saved by older versions of the app.
 *
 * v0/v1 → v2: the neon themes were replaced by the liquid themes. Someone who never
 * changed the theme (only the old default was ever used) lands on Classic; anyone
 * who picked a theme gets its closest new liquid. Achievement progress is kept.
 *
 * v2 → v3: the built-in ideas were rewritten with new ids (idea_0001…). History
 * entries for the old seed ids (seed_0001…) no longer match anything, so they're
 * dropped. Custom ideas, plans (which keep their own titles) and stats are kept.
 */
export function migratePersistedState(persisted: unknown, fromVersion: number): AnyState {
  const state: AnyState = persisted && typeof persisted === "object" ? { ...(persisted as AnyState) } : {};

  if (fromVersion < 2 && state.settings) {
    const settings = { ...state.settings };
    const stats = { ...(settings._stats ?? {}) };
    const usedBefore = Object.keys(stats.themesUsed ?? {});
    const neverChanged = usedBefore.length <= 1 && (settings.themeId === "neonViolet" || !settings.themeId);

    let nextTheme: ThemeId;
    if (neverChanged) nextTheme = DEFAULT_THEME_ID;
    else if (isThemeId(settings.themeId)) nextTheme = settings.themeId;
    else nextTheme = LEGACY_THEME_MAP[settings.themeId] ?? DEFAULT_THEME_ID;

    const themesUsed: Record<string, boolean> = {};
    for (const old of usedBefore) {
      const mapped = isThemeId(old) ? old : LEGACY_THEME_MAP[old];
      if (mapped) themesUsed[mapped] = true;
    }
    themesUsed[nextTheme] = true;

    settings.themeId = nextTheme;
    settings._stats = { ...stats, themesUsed };
    state.settings = settings;
  }

  if (fromVersion < 3 && state.history && typeof state.history === "object") {
    state.history = Object.fromEntries(Object.entries(state.history).filter(([id]) => !id.startsWith("seed_")));
  }

  return state;
}
