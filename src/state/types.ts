import type { ThemeId } from "../theme/themes";
import type { AchievementId } from "../data/achievements";

export type { ThemeId };

export type ReminderOffset = "none" | "1h" | "3h" | "1d";

export type Idea = {
  id: string;
  title: string;
  category: string;
  isCustom: boolean;
};

export type RollResult = { rolledAtIso: string; ideaIds: string[] };

export type HistoryItem = {
  ideaId: string;
  lastRolledAtIso: string;
  includeInPool: boolean;
  timesRolled: number;
};

export type Plan = {
  id: string;
  title: string;
  ideaId?: string;
  scheduledAtIso: string;
  reminderOffset: ReminderOffset;
  notes?: string;
  notificationId?: string;
  createdAtIso: string;
  completedAtIso?: string;
};

export type AchievementState = { id: AchievementId; unlocked: boolean; unlockedAtIso?: string };

export type UsageStats = {
  totalRolls: number;
  totalFaceOffs: number;
  totalSaves: number;
  totalCustomAdded: number;
  totalPlansRescheduled: number;
  totalRemindersScheduled: number;
  daysUsed: Record<string, boolean>;
  themesUsed: Record<string, boolean>;
  lastRollAtIso?: string;
};

export type AppSettings = {
  rollCount: 1 | 2;
  themeId: ThemeId;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  shakeSensitivity: number; // 1..5
  notificationsEnabled: boolean;
  defaultReminderOffset: ReminderOffset;
  faceOffMode: boolean;
  yourName: string;
  partnerName: string;
  /** Hidden usage stats that drive achievements */
  _stats: UsageStats;
};

export type Filters = {
  categoriesEnabled: Record<string, boolean>;
  includeCustomIdeas: boolean;
};

export type RollError = "EMPTY_POOL" | "INSUFFICIENT_POOL";
export type RollOutcome = { ideas: Idea[]; rollResult: RollResult } | { error: RollError };

/** What gets written to storage */
export type PersistedState = {
  settings: AppSettings;
  filters: Filters;
  customIdeas: Idea[];
  history: Record<string, HistoryItem>;
  rolls: RollResult[];
  plans: Plan[];
  achievements: Record<AchievementId, AchievementState>;
};
