import { useState } from "react";
import { useOpenSession } from "../hooks/useOpenSession";
import { Platform, StyleSheet, TextInput, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from "@react-native-community/datetimepicker";

import Sheet from "./Sheet";
import { Button, Chip, Segmented, T } from "./ui";
import { useTheme } from "../theme/ThemeProvider";
import { fonts, palette, radii, space } from "../theme/palette";
import { formatWhen, quickDateOptions, REMINDER_LABELS } from "../utils/time";
import type { ReminderOffset } from "../state/types";

const REMINDERS: { value: ReminderOffset; label: string }[] = [
  { value: "none", label: "None" },
  { value: "1h", label: "1 hr" },
  { value: "3h", label: "3 hr" },
  { value: "1d", label: "1 day" },
];

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  defaultReminder: ReminderOffset;
  initialDate?: Date;
  confirmLabel?: string;
  heading?: string;
  onConfirm: (scheduledAtIso: string, reminderOffset: ReminderOffset, notes?: string) => void | Promise<void>;
};

export default function SaveDateSheet(props: Props) {
  const session = useOpenSession(props.visible);
  return (
    <Sheet visible={props.visible} onClose={props.onClose} title={props.heading ?? "Save this date"} subtitle={props.title}>
      <SaveDateForm key={session} {...props} />
    </Sheet>
  );
}

function SaveDateForm({ onClose, defaultReminder, initialDate, confirmLabel = "Save date", onConfirm }: Props) {
  const theme = useTheme();
  const [quick] = useState(() => quickDateOptions(new Date()));
  const [date, setDate] = useState<Date>(initialDate ?? quick[0].date);
  const [picked, setPicked] = useState<string>(initialDate ? "custom" : quick[0].id);
  const [notes, setNotes] = useState("");
  const [reminder, setReminder] = useState<ReminderOffset>(defaultReminder);

  const choose = (id: string, d: Date) => {
    setPicked(id);
    setDate(d);
  };

  const openAndroid = (mode: "date" | "time") =>
    DateTimePickerAndroid.open({
      value: date,
      mode,
      is24Hour: false,
      onChange: (e: DateTimePickerEvent, d?: Date) => {
        if (e.type === "set" && d) choose("custom", d);
      },
    });

  return (
    <>
      <T variant="label">When</T>
      <View style={styles.chips}>
        {quick.map((q) => (
          <Chip key={q.id} label={q.label} on={picked === q.id} onPress={() => choose(q.id, q.date)} />
        ))}
        {Platform.OS !== "web" ? (
          <Chip label="Pick a time" icon="time-outline" on={picked === "custom"} onPress={() => setPicked("custom")} />
        ) : null}
      </View>

      {picked === "custom" && Platform.OS === "ios" ? (
        <DateTimePicker
          value={date}
          mode="datetime"
          display="spinner"
          themeVariant="dark"
          accentColor={theme.glow}
          minuteInterval={5}
          onChange={(_e, d) => d && setDate(d)}
          style={{ marginTop: space.sm }}
        />
      ) : null}
      {picked === "custom" && Platform.OS === "android" ? (
        <View style={[styles.chips, { marginTop: space.sm }]}>
          <Button label="Change day" icon="calendar-outline" variant="secondary" size="sm" onPress={() => openAndroid("date")} />
          <Button label="Change time" icon="time-outline" variant="secondary" size="sm" onPress={() => openAndroid("time")} />
        </View>
      ) : null}

      <View style={[styles.when, { borderColor: palette.hairline }]}>
        <T variant="heading" testID="save-when">
          {formatWhen(date.toISOString())}
        </T>
      </View>

      <T variant="label" style={{ marginTop: space.xl }}>
        Reminder
      </T>
      <View style={{ marginTop: space.sm }}>
        <Segmented label="Reminder" options={REMINDERS} value={reminder} onChange={setReminder} />
      </View>
      <T variant="caption" style={{ marginTop: 6 }}>
        {REMINDER_LABELS[reminder]}
      </T>

      <T variant="label" style={{ marginTop: space.xl }}>
        Notes
      </T>
      <TextInput
        value={notes}
        onChangeText={setNotes}
        placeholder="Tickets, address, who's driving…"
        placeholderTextColor={palette.faint}
        style={styles.input}
        multiline
        accessibilityLabel="Notes"
      />

      <View style={styles.actions}>
        <Button label="Cancel" variant="secondary" onPress={onClose} />
        <Button
          label={confirmLabel}
          icon="checkmark"
          style={{ flex: 1 }}
          onPress={async () => {
            await onConfirm(date.toISOString(), reminder, notes.trim() || undefined);
            onClose();
          }}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: space.sm },
  when: {
    marginTop: space.md,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  input: {
    marginTop: space.sm,
    minHeight: 72,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.hairline,
    backgroundColor: "rgba(228,228,252,0.05)",
    color: palette.text,
    padding: space.md,
    fontFamily: fonts.regular,
    fontSize: 15,
    textAlignVertical: "top",
  },
  actions: { flexDirection: "row", gap: 10, marginTop: space.xl },
});
