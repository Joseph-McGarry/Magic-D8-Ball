import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { SEED_IDEAS } from "../data/seedIdeas";
import { CATEGORIES } from "../data/categories";
import { ACHIEVEMENTS, type AchievementId } from "../data/achievements";
import { DEFAULT_THEME_ID, THEMES, type ThemeId } from "../theme/themes";
import { nowIso, startOfDayIso } from "../utils/time";
import { pickIdeasFromPool, type Rng } from "../utils/random";
import { makeId } from "../utils/ids";
import { schedulePlanNotification, cancelPlanNotification } from "../notifications/notifications";
import { STORAGE_KEY, STORAGE_VERSION, migratePersistedState } from "../storage/migrations";
import type {
  AchievementState,
  AppSettings,
  Filters,
  HistoryItem,
  Idea,
  PersistedState,
  Plan,
  ReminderOffset,
  RollOutcome,
  RollResult,
  UsageStats,
} from "./types";

export type * from "./types";

const SEED_LIST: Idea[] = SEED_IDEAS.map((i) => ({ id: i.id, title: i.title, category: i.category, isCustom: false }));
const SEED_BY_ID = new Map(SEED_LIST.map((i) => [i.id, i]));

export type AppState = PersistedState & {
  hydrated: boolean;
  lastAchievementToast?: { id: AchievementId; title: string; flavor?: string; icon: string };

  getAllIdeas: () => Idea[];
  getIdeaById: (id: string) => Idea | undefined;
  getPoolIdeas: () => Idea[];

  setTheme: (id: ThemeId) => void;
  setRollCount: (count: 1 | 2) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setDefaultReminderOffset: (offset: ReminderOffset) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setShakeSensitivity: (value: number) => void;
  setFaceOffMode: (enabled: boolean) => void;
  setYourName: (name: string) => void;
  setPartnerName: (name: string) => void;

  toggleCategory: (category: string) => void;
  setAllCategories: (enabled: boolean) => void;
  setIncludeCustomIdeas: (enabled: boolean) => void;

  addCustomIdea: (title: string) => void;
  deleteCustomIdea: (id: string) => void;

  toggleHistoryInclude: (ideaId: string) => void;
  /** Takes an idea out of the pool ("Not for us") */
  excludeIdea: (ideaId: string) => void;

  roll: (rng?: Rng) => RollOutcome;
  recordFaceOff: () => void;

  savePlan: (input: { idea: Idea; scheduledAtIso: string; reminderOffset: ReminderOffset; notes?: string }) => Promise<void>;
  reschedulePlan: (planId: string, scheduledAtIso: string, reminderOffset: ReminderOffset) => Promise<void>;
  togglePlanDone: (planId: string) => void;
  deletePlan: (planId: string) => Promise<void>;
  cancelPlanReminder: (planId: string) => Promise<void>;

  clearAchievementToast: () => void;
  /** Puts everything back to a fresh install */
  resetAll: () => void;
};

function initAchievements(): Record<AchievementId, AchievementState> {
  const map = {} as Record<AchievementId, AchievementState>;
  for (const a of ACHIEVEMENTS) map[a.id] = { id: a.id, unlocked: false };
  return map;
}

export function initialPersistedState(): PersistedState {
  const settings: AppSettings = {
    rollCount: 1,
    themeId: DEFAULT_THEME_ID,
    soundEnabled: true,
    hapticsEnabled: true,
    shakeSensitivity: 3,
    notificationsEnabled: true,
    defaultReminderOffset: "none",
    faceOffMode: false,
    yourName: "",
    partnerName: "",
    _stats: {
      totalRolls: 0,
      totalFaceOffs: 0,
      totalSaves: 0,
      totalCustomAdded: 0,
      totalPlansRescheduled: 0,
      totalRemindersScheduled: 0,
      daysUsed: { [startOfDayIso(nowIso())]: true },
      themesUsed: { [DEFAULT_THEME_ID]: true },
    },
  };
  const filters: Filters = {
    categoriesEnabled: Object.fromEntries(CATEGORIES.map((c) => [c, true])),
    includeCustomIdeas: true,
  };
  return { settings, filters, customIdeas: [], history: {}, rolls: [], plans: [], achievements: initAchievements() };
}

export function allIdeas(customIdeas: readonly Idea[]): Idea[] {
  return [...SEED_LIST, ...customIdeas];
}

/** Pure pool filter, shared by the store and by screens that memoise it. */
export function computePool(all: readonly Idea[], filters: Filters, history: Record<string, HistoryItem>): Idea[] {
  return all.filter((idea) => {
    if (idea.isCustom) {
      if (!filters.includeCustomIdeas) return false;
    } else if (!filters.categoriesEnabled[idea.category]) return false;
    return history[idea.id]?.includeInPool !== false;
  });
}

type SetState = (partial: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void;
type GetState = () => AppState;
type CounterKey = { [K in keyof UsageStats]-?: UsageStats[K] extends number ? K : never }[keyof UsageStats];

const bump = (s: AppState, key: CounterKey): Partial<AppState> => ({
  settings: { ...s.settings, _stats: { ...s.settings._stats, [key]: s.settings._stats[key] + 1 } },
});

function unlock(set: SetState, get: GetState, id: AchievementId) {
  if (get().achievements[id]?.unlocked) return;
  const meta = ACHIEVEMENTS.find((a) => a.id === id);
  set((s) => ({
    achievements: { ...s.achievements, [id]: { id, unlocked: true, unlockedAtIso: nowIso() } },
    lastAchievementToast: meta ? { id: meta.id, title: meta.title, flavor: meta.flavor, icon: meta.icon } : undefined,
  }));
}

function evaluateAchievements(set: SetState, get: GetState) {
  const s = get();
  const stats = s.settings._stats;
  const check = (id: AchievementId, cond: boolean) => {
    if (cond && !get().achievements[id]?.unlocked) unlock(set, get, id);
  };

  const daysUsed = Object.keys(stats.daysUsed).length;
  const themesUsed = Object.keys(stats.themesUsed).length;
  const historyCount = Object.keys(s.history).length;
  const excluded = Object.values(s.history).filter((h) => !h.includeInPool).length;
  const hour = stats.lastRollAtIso ? new Date(stats.lastRollAtIso).getHours() : null;

  check("first_roll", stats.totalRolls >= 1);
  check("three_rolls", stats.totalRolls >= 3);
  check("ten_rolls", stats.totalRolls >= 10);
  check("save_one", stats.totalSaves >= 1);
  check("save_five", stats.totalSaves >= 5);
  check("save_ten", stats.totalSaves >= 10);
  check("custom_one", stats.totalCustomAdded >= 1);
  check("custom_five", stats.totalCustomAdded >= 5);
  check("faceoff_one", stats.totalFaceOffs >= 1);
  check("faceoff_five", stats.totalFaceOffs >= 5);
  check("exclude_one", excluded >= 1);
  check("exclude_five", excluded >= 5);
  check("history_hoarder", historyCount >= 25);
  check("streak_two_days", daysUsed >= 2);
  check("streak_seven_days", daysUsed >= 7);
  check("theme_two", themesUsed >= 2);
  check("theme_all", themesUsed >= THEMES.length);
  check("late_night", hour !== null && hour <= 2);
  check("early_bird", hour === 6 || hour === 7);

  const byCategory: Record<string, number> = {};
  for (const h of Object.values(s.history)) {
    const idea = s.getIdeaById(h.ideaId);
    if (idea) byCategory[idea.category] = (byCategory[idea.category] ?? 0) + h.timesRolled;
  }
  check("cozy_bias", (byCategory["Cozy / Stay-In"] ?? 0) >= 12);
  check("outdoor_bias", (byCategory["Outdoors / Nature"] ?? 0) >= 12);
  check("culture_bias", (byCategory["Culture & Events"] ?? 0) >= 10);

  const enabled = Object.values(s.filters.categoriesEnabled).filter(Boolean).length;
  check("filter_tweak", enabled < CATEGORIES.length || !s.filters.includeCustomIdeas);
  check(
    "reminder_on",
    s.plans.some((p) => !!p.notificationId),
  );
  check("reschedule_one", stats.totalPlansRescheduled >= 1);
}

async function scheduleReminder(
  set: SetState,
  get: GetState,
  planId: string,
  title: string,
  scheduledAtIso: string,
  reminderOffset: ReminderOffset,
) {
  if (!get().settings.notificationsEnabled || reminderOffset === "none") return;
  const res = await schedulePlanNotification(planId, title, scheduledAtIso, reminderOffset);
  if (!res.ok) return;
  set((s) => ({
    plans: s.plans.map((p) => (p.id === planId ? { ...p, notificationId: res.notificationId } : p)),
    ...bump(s, "totalRemindersScheduled"),
  }));
  evaluateAchievements(set, get);
}

const excludedEntry = (ideaId: string): HistoryItem => ({
  ideaId,
  lastRolledAtIso: new Date(0).toISOString(),
  includeInPool: false,
  timesRolled: 0,
});

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialPersistedState(),
      hydrated: false,

      getAllIdeas: () => allIdeas(get().customIdeas),
      getIdeaById: (id) => SEED_BY_ID.get(id) ?? get().customIdeas.find((c) => c.id === id),
      getPoolIdeas: () => computePool(get().getAllIdeas(), get().filters, get().history),

      setTheme: (id) => {
        set((s) => ({
          settings: {
            ...s.settings,
            themeId: id,
            _stats: {
              ...s.settings._stats,
              themesUsed: { ...s.settings._stats.themesUsed, [id]: true },
              daysUsed: { ...s.settings._stats.daysUsed, [startOfDayIso(nowIso())]: true },
            },
          },
        }));
        evaluateAchievements(set, get);
      },

      setRollCount: (count) => set((s) => ({ settings: { ...s.settings, rollCount: count, faceOffMode: count === 2 } })),
      setNotificationsEnabled: (enabled) => set((s) => ({ settings: { ...s.settings, notificationsEnabled: enabled } })),
      setDefaultReminderOffset: (offset) => set((s) => ({ settings: { ...s.settings, defaultReminderOffset: offset } })),
      setSoundEnabled: (enabled) => set((s) => ({ settings: { ...s.settings, soundEnabled: enabled } })),
      setHapticsEnabled: (enabled) => set((s) => ({ settings: { ...s.settings, hapticsEnabled: enabled } })),
      setShakeSensitivity: (value) =>
        set((s) => ({ settings: { ...s.settings, shakeSensitivity: Math.max(1, Math.min(5, Math.round(value))) } })),
      setFaceOffMode: (enabled) =>
        set((s) => ({ settings: { ...s.settings, faceOffMode: enabled, rollCount: enabled ? 2 : 1 } })),
      setYourName: (name) => set((s) => ({ settings: { ...s.settings, yourName: name } })),
      setPartnerName: (name) => set((s) => ({ settings: { ...s.settings, partnerName: name } })),

      toggleCategory: (category) => {
        set((s) => ({
          filters: {
            ...s.filters,
            categoriesEnabled: { ...s.filters.categoriesEnabled, [category]: !s.filters.categoriesEnabled[category] },
          },
        }));
        evaluateAchievements(set, get);
      },

      setAllCategories: (enabled) => {
        set((s) => ({ filters: { ...s.filters, categoriesEnabled: Object.fromEntries(CATEGORIES.map((c) => [c, enabled])) } }));
        evaluateAchievements(set, get);
      },

      setIncludeCustomIdeas: (enabled) => {
        set((s) => ({ filters: { ...s.filters, includeCustomIdeas: enabled } }));
        evaluateAchievements(set, get);
      },

      addCustomIdea: (title) => {
        const trimmed = title.replace(/\s+/g, " ").trim();
        if (!trimmed) return;
        const idea: Idea = { id: makeId("custom"), title: trimmed, category: "Custom", isCustom: true };
        set((s) => ({ customIdeas: [idea, ...s.customIdeas], ...bump(s, "totalCustomAdded") }));
        evaluateAchievements(set, get);
      },

      deleteCustomIdea: (id) =>
        set((s) => {
          const history = { ...s.history };
          delete history[id];
          return { customIdeas: s.customIdeas.filter((c) => c.id !== id), history };
        }),

      toggleHistoryInclude: (ideaId) => {
        set((s) => {
          const current = s.history[ideaId];
          const next = current ? { ...current, includeInPool: !current.includeInPool } : excludedEntry(ideaId);
          return { history: { ...s.history, [ideaId]: next } };
        });
        evaluateAchievements(set, get);
      },

      excludeIdea: (ideaId) => {
        set((s) => {
          const current = s.history[ideaId];
          const next = current ? { ...current, includeInPool: false } : excludedEntry(ideaId);
          return { history: { ...s.history, [ideaId]: next } };
        });
        evaluateAchievements(set, get);
      },

      roll: (rng) => {
        const pool = get().getPoolIdeas();
        const count: 1 | 2 = get().settings.faceOffMode ? 2 : get().settings.rollCount;
        if (pool.length === 0) return { error: "EMPTY_POOL" };
        if (count === 2 && pool.length < 2) return { error: "INSUFFICIENT_POOL" };

        const ideas = pickIdeasFromPool(pool, count, rng);
        const rolledAtIso = nowIso();
        const rollResult: RollResult = { rolledAtIso, ideaIds: ideas.map((i) => i.id) };

        set((s) => {
          const history = { ...s.history };
          for (const idea of ideas) {
            const prev = history[idea.id];
            history[idea.id] = {
              ideaId: idea.id,
              lastRolledAtIso: rolledAtIso,
              includeInPool: prev ? prev.includeInPool : true,
              timesRolled: (prev?.timesRolled ?? 0) + 1,
            };
          }
          return {
            rolls: [rollResult, ...s.rolls].slice(0, 200),
            history,
            settings: {
              ...s.settings,
              _stats: {
                ...s.settings._stats,
                totalRolls: s.settings._stats.totalRolls + 1,
                daysUsed: { ...s.settings._stats.daysUsed, [startOfDayIso(rolledAtIso)]: true },
                lastRollAtIso: rolledAtIso,
              },
            },
          };
        });
        evaluateAchievements(set, get);
        return { ideas, rollResult };
      },

      recordFaceOff: () => {
        set((s) => bump(s, "totalFaceOffs"));
        evaluateAchievements(set, get);
      },

      savePlan: async ({ idea, scheduledAtIso, reminderOffset, notes }) => {
        const plan: Plan = {
          id: makeId("plan"),
          title: idea.title,
          ideaId: idea.id,
          scheduledAtIso,
          reminderOffset,
          notes,
          createdAtIso: nowIso(),
        };
        set((s) => ({ plans: [plan, ...s.plans], ...bump(s, "totalSaves") }));
        evaluateAchievements(set, get);
        await scheduleReminder(set, get, plan.id, plan.title, scheduledAtIso, reminderOffset);
      },

      reschedulePlan: async (planId, scheduledAtIso, reminderOffset) => {
        const plan = get().plans.find((p) => p.id === planId);
        if (!plan) return;
        if (plan.notificationId) await cancelPlanNotification(plan.notificationId);
        set((s) => ({
          plans: s.plans.map((p) =>
            p.id === planId ? { ...p, scheduledAtIso, reminderOffset, notificationId: undefined, completedAtIso: undefined } : p,
          ),
          ...bump(s, "totalPlansRescheduled"),
        }));
        evaluateAchievements(set, get);
        await scheduleReminder(set, get, planId, plan.title, scheduledAtIso, reminderOffset);
      },

      togglePlanDone: (planId) =>
        set((s) => ({
          plans: s.plans.map((p) => (p.id === planId ? { ...p, completedAtIso: p.completedAtIso ? undefined : nowIso() } : p)),
        })),

      deletePlan: async (planId) => {
        const plan = get().plans.find((p) => p.id === planId);
        if (!plan) return;
        if (plan.notificationId) await cancelPlanNotification(plan.notificationId);
        set((s) => ({ plans: s.plans.filter((p) => p.id !== planId) }));
      },

      cancelPlanReminder: async (planId) => {
        const plan = get().plans.find((p) => p.id === planId);
        if (!plan?.notificationId) return;
        await cancelPlanNotification(plan.notificationId);
        set((s) => ({
          plans: s.plans.map((p) => (p.id === planId ? { ...p, notificationId: undefined, reminderOffset: "none" } : p)),
        }));
      },

      clearAchievementToast: () => set({ lastAchievementToast: undefined }),
      resetAll: () => set({ ...initialPersistedState(), lastAchievementToast: undefined }),
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persisted, version) => migratePersistedState(persisted, version) as unknown as PersistedState,
      partialize: (s): PersistedState => ({
        settings: s.settings,
        filters: s.filters,
        customIdeas: s.customIdeas,
        history: s.history,
        rolls: s.rolls,
        plans: s.plans,
        achievements: s.achievements,
      }),
      // Layer saved data over fresh defaults so settings or achievements added in a
      // newer version still exist for people upgrading.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PersistedState>;
        return {
          ...current,
          ...p,
          settings: { ...current.settings, ...p.settings, _stats: { ...current.settings._stats, ...p.settings?._stats } },
          filters: {
            ...current.filters,
            ...p.filters,
            categoriesEnabled: { ...current.filters.categoriesEnabled, ...p.filters?.categoriesEnabled },
          },
          achievements: { ...current.achievements, ...p.achievements },
        };
      },
      onRehydrateStorage: () => () => {
        useAppStore.setState({ hydrated: true });
      },
    },
  ),
);
