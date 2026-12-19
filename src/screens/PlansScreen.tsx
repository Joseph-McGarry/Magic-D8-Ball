import { useMemo, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";

import { Button, Card, IconButton, Screen, SectionLabel, T } from "../components/ui";
import SaveDateSheet from "../components/SaveDateSheet";
import { EightDisc } from "../components/MagicBall";
import { useAppStore, type Plan } from "../state/store";
import { useTheme } from "../theme/ThemeProvider";
import { fonts, palette, radii, space } from "../theme/palette";
import { withAlpha } from "../theme/themes";
import { formatTime, isPast, REMINDER_LABELS } from "../utils/time";

export function splitPlans(plans: Plan[], now = Date.now()) {
  const upcoming = plans
    .filter((p) => !p.completedAtIso && !isPast(p.scheduledAtIso, now))
    .sort((a, b) => a.scheduledAtIso.localeCompare(b.scheduledAtIso));
  const past = plans
    .filter((p) => p.completedAtIso || isPast(p.scheduledAtIso, now))
    .sort((a, b) => b.scheduledAtIso.localeCompare(a.scheduledAtIso));
  return { upcoming, past };
}

export default function PlansScreen() {
  const navigation = useNavigation<any>();
  const plans = useAppStore((s) => s.plans);
  const reschedulePlan = useAppStore((s) => s.reschedulePlan);
  const deletePlan = useAppStore((s) => s.deletePlan);
  const cancelPlanReminder = useAppStore((s) => s.cancelPlanReminder);
  const togglePlanDone = useAppStore((s) => s.togglePlanDone);
  const defaultReminder = useAppStore((s) => s.settings.defaultReminderOffset);
  const [editing, setEditing] = useState<Plan | null>(null);

  const { upcoming, past } = useMemo(() => splitPlans(plans), [plans]);

  const confirmDelete = (p: Plan) =>
    Alert.alert("Delete this date?", "It will be removed along with any reminder.", [
      { text: "Keep", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void deletePlan(p.id) },
    ]);

  const row = (p: Plan) => (
    <PlanCard
      key={p.id}
      plan={p}
      onToggleDone={() => togglePlanDone(p.id)}
      onReschedule={() => setEditing(p)}
      onCancelReminder={() => void cancelPlanReminder(p.id)}
      onDelete={() => confirmDelete(p)}
    />
  );

  return (
    <Screen title="Plans" subtitle={upcoming.length ? `${upcoming.length} coming up` : "Your saved dates live here."}>
      {plans.length === 0 ? (
        <Card style={styles.empty}>
          <EightDisc radius={34} id="plans-empty" />
          <T variant="heading" style={{ marginTop: space.lg, textAlign: "center" }}>
            No dates on the books yet
          </T>
          <T style={{ textAlign: "center", marginTop: 4 }}>Ask the ball, then save the idea you like.</T>
          <Button
            label="Ask the ball"
            icon="sparkles"
            onPress={() => navigation.navigate("Ball")}
            style={{ marginTop: space.lg }}
          />
        </Card>
      ) : null}

      {upcoming.length ? <SectionLabel>Coming up</SectionLabel> : null}
      {upcoming.map(row)}

      {past.length ? <SectionLabel>Done and past</SectionLabel> : null}
      {past.map(row)}

      <SaveDateSheet
        visible={!!editing}
        heading="Reschedule"
        confirmLabel="Reschedule"
        title={editing?.title ?? ""}
        defaultReminder={editing?.reminderOffset ?? defaultReminder}
        initialDate={editing ? new Date(editing.scheduledAtIso) : undefined}
        onClose={() => setEditing(null)}
        onConfirm={async (iso, offset) => {
          if (editing) await reschedulePlan(editing.id, iso, offset);
        }}
      />
    </Screen>
  );
}

function PlanCard({
  plan,
  onToggleDone,
  onReschedule,
  onCancelReminder,
  onDelete,
}: {
  plan: Plan;
  onToggleDone: () => void;
  onReschedule: () => void;
  onCancelReminder: () => void;
  onDelete: () => void;
}) {
  const theme = useTheme();
  const d = new Date(plan.scheduledAtIso);
  const done = !!plan.completedAtIso;
  return (
    <Card style={[styles.plan, done && { opacity: 0.6 }]}>
      <View style={styles.planTop}>
        <View style={[styles.tile, { backgroundColor: withAlpha(theme.glow, 0.14), borderColor: withAlpha(theme.glow, 0.4) }]}>
          <T style={[styles.month, { color: theme.glow }]}>{d.toLocaleDateString(undefined, { month: "short" })}</T>
          <T style={styles.day}>{d.getDate()}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T variant="heading" style={done ? styles.strike : undefined} numberOfLines={3}>
            {plan.title}
          </T>
          <T variant="caption" style={{ marginTop: 2 }}>
            {d.toLocaleDateString(undefined, { weekday: "long" })} · {formatTime(plan.scheduledAtIso)}
          </T>
          {plan.notificationId ? (
            <View style={styles.badge}>
              <Ionicons name="notifications" size={12} color={theme.glow} />
              <T variant="caption" style={{ color: palette.mist }}>
                {REMINDER_LABELS[plan.reminderOffset]}
              </T>
            </View>
          ) : null}
        </View>
      </View>
      {plan.notes ? <T style={{ marginTop: space.md }}>{plan.notes}</T> : null}
      <View style={styles.actions}>
        <IconButton
          icon={done ? "arrow-undo" : "checkmark-done"}
          label={done ? "Mark as not done" : "Mark as done"}
          tone="accent"
          onPress={onToggleDone}
        />
        <IconButton icon="calendar-outline" label="Reschedule" onPress={onReschedule} />
        {plan.notificationId ? (
          <IconButton icon="notifications-off-outline" label="Turn off reminder" onPress={onCancelReminder} />
        ) : null}
        <View style={{ flex: 1 }} />
        <IconButton icon="trash-outline" label="Delete" tone="danger" onPress={onDelete} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: "center", paddingVertical: space.xxl },
  plan: { marginBottom: space.md },
  planTop: { flexDirection: "row", gap: space.md },
  tile: { width: 58, height: 64, borderRadius: radii.md, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  month: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase" },
  day: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 30, color: palette.text },
  strike: { textDecorationLine: "line-through" },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  actions: { flexDirection: "row", gap: 8, marginTop: space.md, alignItems: "center" },
});
