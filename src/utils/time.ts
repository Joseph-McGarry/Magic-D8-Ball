import type { ReminderOffset } from "../state/types";

export function nowIso() {
  return new Date().toISOString();
}

export function startOfDayIso(iso: string) {
  const d = new Date(iso);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function formatWhen(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function isPast(iso: string, now: number = Date.now()) {
  return new Date(iso).getTime() < now;
}

const OFFSET_MS: Record<ReminderOffset, number> = {
  none: 0,
  "1h": 60 * 60 * 1000,
  "3h": 3 * 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
};

export function applyReminderOffset(scheduledAtIso: string, offset: ReminderOffset) {
  return new Date(new Date(scheduledAtIso).getTime() - OFFSET_MS[offset]).toISOString();
}

export const REMINDER_LABELS: Record<ReminderOffset, string> = {
  none: "No reminder",
  "1h": "1 hour before",
  "3h": "3 hours before",
  "1d": "1 day before",
};

export type QuickDate = { id: string; label: string; date: Date };

/**
 * One-tap date suggestions for the save sheet. Evening dates default to 7:00 PM.
 */
export function quickDateOptions(now: Date = new Date()): QuickDate[] {
  const at = (base: Date, days: number, hour: number, minute = 0) => {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    d.setHours(hour, minute, 0, 0);
    return d;
  };
  const out: QuickDate[] = [];
  const tonight = at(now, 0, 19, 0);
  if (tonight.getTime() - now.getTime() > 30 * 60 * 1000) {
    out.push({ id: "tonight", label: "Tonight", date: tonight });
  }
  out.push({ id: "tomorrow", label: "Tomorrow", date: at(now, 1, 19, 0) });

  const day = now.getDay(); // 0 = Sunday … 6 = Saturday
  const toFriday = (5 - day + 7) % 7 || 7;
  const toSaturday = (6 - day + 7) % 7 || 7;
  if (toFriday > 1 && toFriday < 7) out.push({ id: "friday", label: "Friday", date: at(now, toFriday, 19, 0) });
  if (toSaturday > 1 && toSaturday < 7) out.push({ id: "saturday", label: "Saturday", date: at(now, toSaturday, 11, 0) });
  out.push({ id: "nextWeek", label: "In a week", date: at(now, 7, 19, 0) });
  return out;
}
