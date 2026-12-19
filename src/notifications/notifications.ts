import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { applyReminderOffset, isPast } from "../utils/time";
import type { ReminderOffset } from "../state/types";

const CHANNEL_ID = "date-reminders";
const supported = Platform.OS === "ios" || Platform.OS === "android";

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

let channelReady: Promise<unknown> | null = null;
function ensureChannel() {
  if (Platform.OS !== "android") return Promise.resolve();
  channelReady ??= Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Date reminders",
    // AndroidImportance is re-exported with `export *`, which eslint-plugin-import can't follow.
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  return channelReady;
}

export async function ensurePermissions() {
  const perms = await Notifications.getPermissionsAsync();
  if (perms.status === "granted") return { ok: true as const };
  const req = await Notifications.requestPermissionsAsync();
  return { ok: req.status === "granted" };
}

export type ScheduleResult = { ok: true; notificationId: string } | { ok: false; reason: string };

export async function schedulePlanNotification(
  planId: string,
  title: string,
  scheduledAtIso: string,
  offset: ReminderOffset,
): Promise<ScheduleResult> {
  if (!supported) return { ok: false, reason: "UNSUPPORTED_PLATFORM" };
  if (offset === "none") return { ok: false, reason: "NO_OFFSET" };

  const whenIso = applyReminderOffset(scheduledAtIso, offset);
  if (isPast(whenIso)) return { ok: false, reason: "IN_PAST" };

  try {
    const perm = await ensurePermissions();
    if (!perm.ok) return { ok: false, reason: "NO_PERMISSION" };
    await ensureChannel();

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: { title: "Your date is coming up", body: title, data: { planId } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(whenIso),
        channelId: CHANNEL_ID,
      },
    });
    return { ok: true, notificationId };
  } catch {
    return { ok: false, reason: "SCHEDULE_FAILED" };
  }
}

export async function cancelPlanNotification(notificationId: string) {
  if (!supported) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Already fired or removed.
  }
}
