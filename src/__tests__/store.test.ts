import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

import { computePool, initialPersistedState, useAppStore } from "../state/store";
import { CATEGORIES } from "../data/categories";
import { SEED_IDEAS } from "../data/seedIdeas";
import { STORAGE_KEY, migratePersistedState } from "../storage/migrations";

const store = () => useAppStore.getState();

beforeEach(() => {
  store().resetAll();
  jest.clearAllMocks();
});

describe("pool and rolling", () => {
  it("starts with every seed idea in the pool", () => {
    expect(store().getPoolIdeas()).toHaveLength(SEED_IDEAS.length);
  });

  it("rolls one idea from the pool and records history and stats", () => {
    const res = store().roll(() => 0);
    if ("error" in res) throw new Error("expected ideas");
    expect(res.ideas).toHaveLength(1);
    const id = res.ideas[0].id;
    expect(store().history[id]).toMatchObject({ timesRolled: 1, includeInPool: true });
    expect(store().settings._stats.totalRolls).toBe(1);
    expect(store().rolls[0].ideaIds).toEqual([id]);
  });

  it("rolls two different ideas in Face Off mode", () => {
    store().setFaceOffMode(true);
    const res = store().roll();
    if ("error" in res) throw new Error("expected ideas");
    expect(res.ideas).toHaveLength(2);
    expect(res.ideas[0].id).not.toBe(res.ideas[1].id);
  });

  it("only rolls from enabled categories", () => {
    store().setAllCategories(false);
    store().toggleCategory("Romantic");
    for (let i = 0; i < 20; i++) {
      const res = store().roll();
      if ("error" in res) throw new Error("expected ideas");
      expect(res.ideas[0].category).toBe("Romantic");
    }
  });

  it("reports an empty pool", () => {
    store().setAllCategories(false);
    expect(store().roll()).toEqual({ error: "EMPTY_POOL" });
  });

  it("reports when Face Off can't find two ideas", () => {
    store().setAllCategories(false);
    store().addCustomIdea("Only idea");
    store().setFaceOffMode(true);
    expect(store().roll()).toEqual({ error: "INSUFFICIENT_POOL" });
  });

  it("'Not for us' takes an idea out of the pool, and history can bring it back", () => {
    const first = SEED_IDEAS[0].id;
    store().excludeIdea(first);
    expect(
      store()
        .getPoolIdeas()
        .some((i) => i.id === first),
    ).toBe(false);
    store().toggleHistoryInclude(first);
    expect(
      store()
        .getPoolIdeas()
        .some((i) => i.id === first),
    ).toBe(true);
  });

  it("computePool respects custom ideas and history", () => {
    const base = initialPersistedState();
    const custom = { id: "c1", title: "Ours", category: "Custom", isCustom: true };
    const pool = computePool([custom], { ...base.filters, includeCustomIdeas: false }, {});
    expect(pool).toEqual([]);
    expect(
      computePool([custom], base.filters, { c1: { ideaId: "c1", includeInPool: false, timesRolled: 0, lastRolledAtIso: "" } }),
    ).toEqual([]);
  });
});

describe("custom ideas", () => {
  it("trims and collapses whitespace, ignores blanks", () => {
    store().addCustomIdea("   ");
    store().addCustomIdea("  Rooftop   picnic ");
    expect(store().customIdeas.map((c) => c.title)).toEqual(["Rooftop picnic"]);
  });

  it("deleting removes the idea and its history", () => {
    store().addCustomIdea("Arcade night");
    const id = store().customIdeas[0].id;
    store().excludeIdea(id);
    store().deleteCustomIdea(id);
    expect(store().customIdeas).toHaveLength(0);
    expect(store().history[id]).toBeUndefined();
  });
});

describe("plans and reminders", () => {
  const idea = { id: SEED_IDEAS[0].id, title: SEED_IDEAS[0].title, category: SEED_IDEAS[0].category, isCustom: false };
  const future = () => new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();

  it("saves a plan and schedules a reminder", async () => {
    await store().savePlan({ idea, scheduledAtIso: future(), reminderOffset: "1h", notes: "Bring snacks" });
    const plan = store().plans[0];
    expect(plan).toMatchObject({ title: idea.title, notes: "Bring snacks", notificationId: "notif-1" });
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(store().achievements.reminder_on.unlocked).toBe(true);
  });

  it("does not schedule when notifications are off", async () => {
    store().setNotificationsEnabled(false);
    await store().savePlan({ idea, scheduledAtIso: future(), reminderOffset: "1h" });
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(store().plans[0].notificationId).toBeUndefined();
  });

  it("rescheduling cancels the old reminder and clears 'done'", async () => {
    await store().savePlan({ idea, scheduledAtIso: future(), reminderOffset: "1h" });
    const id = store().plans[0].id;
    store().togglePlanDone(id);
    await store().reschedulePlan(id, future(), "1d");
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith("notif-1");
    expect(store().plans[0]).toMatchObject({ reminderOffset: "1d", completedAtIso: undefined });
    expect(store().achievements.reschedule_one.unlocked).toBe(true);
  });

  it("deletes a plan", async () => {
    await store().savePlan({ idea, scheduledAtIso: future(), reminderOffset: "none" });
    await store().deletePlan(store().plans[0].id);
    expect(store().plans).toHaveLength(0);
  });
});

describe("achievements", () => {
  it("unlocks First Roll and raises a toast", () => {
    store().roll();
    expect(store().achievements.first_roll.unlocked).toBe(true);
    expect(store().lastAchievementToast?.title).toBe("First Roll");
  });

  it("unlocks theme achievements as liquids are tried", () => {
    store().setTheme("dateNight");
    expect(store().achievements.theme_two.unlocked).toBe(true);
    for (const id of ["ultraviolet", "absinthe", "amberHour", "noir"] as const) store().setTheme(id);
    expect(store().achievements.theme_all.unlocked).toBe(true);
  });

  it("unlocks Curator when the pool is tweaked", () => {
    store().toggleCategory(CATEGORIES[0]);
    expect(store().achievements.filter_tweak.unlocked).toBe(true);
  });
});

describe("persistence and migration", () => {
  it("maps an untouched legacy theme to Classic and keeps the rest", () => {
    const out = migratePersistedState(
      { settings: { themeId: "neonViolet", _stats: { themesUsed: { neonViolet: true }, totalRolls: 9 } }, plans: [{ id: "p" }] },
      0,
    );
    expect(out.settings.themeId).toBe("classic");
    expect(out.settings._stats.totalRolls).toBe(9);
    expect(out.settings._stats.themesUsed).toEqual({ classic: true, ultraviolet: true });
    expect(out.plans).toEqual([{ id: "p" }]);
  });

  it("maps a chosen legacy theme to its closest liquid", () => {
    const out = migratePersistedState(
      { settings: { themeId: "neonLime", _stats: { themesUsed: { neonViolet: true, neonLime: true } } } },
      0,
    );
    expect(out.settings.themeId).toBe("absinthe");
    expect(Object.keys(out.settings._stats.themesUsed).sort()).toEqual(["absinthe", "ultraviolet"]);
  });

  it("drops history for the retired seed ideas but keeps custom ones", () => {
    const out = migratePersistedState(
      {
        history: {
          seed_0001: { ideaId: "seed_0001", includeInPool: false, timesRolled: 2, lastRolledAtIso: "" },
          custom_a: { ideaId: "custom_a", includeInPool: true, timesRolled: 1, lastRolledAtIso: "" },
        },
      },
      2,
    );
    expect(Object.keys(out.history)).toEqual(["custom_a"]);
  });

  it("every built-in idea has a unique id, a known category and a short title", () => {
    const ids = new Set(SEED_IDEAS.map((i) => i.id));
    expect(ids.size).toBe(SEED_IDEAS.length);
    expect(SEED_IDEAS.every((i) => (CATEGORIES as readonly string[]).includes(i.category))).toBe(true);
    expect(SEED_IDEAS.every((i) => i.title.length > 0 && i.title.length <= 70)).toBe(true);
    for (const c of CATEGORIES) expect(SEED_IDEAS.filter((i) => i.category === c).length).toBeGreaterThanOrEqual(50);
  });

  it("rehydrates v1 data from storage, filling in anything new", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 0,
        state: {
          settings: {
            themeId: "neonMagenta",
            soundEnabled: false,
            _stats: { themesUsed: { neonViolet: true, neonMagenta: true }, totalRolls: 4 },
          },
          filters: { categoriesEnabled: { Active: false }, includeCustomIdeas: true },
          customIdeas: [{ id: "custom_x", title: "Mini golf", category: "Custom", isCustom: true }],
          history: {},
          rolls: [],
          plans: [],
          achievements: { first_roll: { id: "first_roll", unlocked: true } },
        },
      }),
    );
    await useAppStore.persist.rehydrate();
    const s = store();
    expect(s.hydrated).toBe(true);
    expect(s.settings.themeId).toBe("dateNight");
    expect(s.settings.soundEnabled).toBe(false);
    expect(s.settings.hapticsEnabled).toBe(true); // default filled in
    expect(s.filters.categoriesEnabled.Active).toBe(false);
    expect(s.filters.categoriesEnabled.Romantic).toBe(true);
    expect(s.achievements.first_roll.unlocked).toBe(true);
    expect(s.achievements.theme_all.unlocked).toBe(false); // new keys exist
    expect(s.customIdeas[0].title).toBe("Mini golf");
  });
});
