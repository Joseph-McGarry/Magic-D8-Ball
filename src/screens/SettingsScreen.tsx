import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";

import { Button, Card, Row, Screen, SectionLabel, Segmented, T, Toggle, type IconName } from "../components/ui";
import { roundedTriangle } from "../components/MagicBall";
import { useAppStore, type ReminderOffset } from "../state/store";
import { ACHIEVEMENTS } from "../data/achievements";
import { THEMES, withAlpha, type ThemeTokens } from "../theme/themes";
import { useTheme } from "../theme/ThemeProvider";
import { fonts, palette, radii, space } from "../theme/palette";

const SENSITIVITY_HINT = ["", "Takes a real shake", "Firm", "Balanced", "Light", "Barely a wiggle"];

export default function SettingsScreen() {
  const theme = useTheme();
  const s = useAppStore((st) => st.settings);
  const setTheme = useAppStore((st) => st.setTheme);
  const setSoundEnabled = useAppStore((st) => st.setSoundEnabled);
  const setHapticsEnabled = useAppStore((st) => st.setHapticsEnabled);
  const setShakeSensitivity = useAppStore((st) => st.setShakeSensitivity);
  const setNotificationsEnabled = useAppStore((st) => st.setNotificationsEnabled);
  const setDefaultReminderOffset = useAppStore((st) => st.setDefaultReminderOffset);
  const setYourName = useAppStore((st) => st.setYourName);
  const setPartnerName = useAppStore((st) => st.setPartnerName);
  const history = useAppStore((st) => st.history);
  const toggleHistoryInclude = useAppStore((st) => st.toggleHistoryInclude);
  const getIdeaById = useAppStore((st) => st.getIdeaById);
  const achievements = useAppStore((st) => st.achievements);
  const resetAll = useAppStore((st) => st.resetAll);
  const [showAllHistory, setShowAllHistory] = useState(false);

  const historyItems = useMemo(
    () => Object.values(history).sort((a, b) => b.lastRolledAtIso.localeCompare(a.lastRolledAtIso)),
    [history],
  );
  const visibleHistory = showAllHistory ? historyItems : historyItems.slice(0, 8);
  const unlocked = ACHIEVEMENTS.filter((a) => achievements[a.id]?.unlocked).length;

  return (
    <Screen title="Settings" subtitle="Make the ball yours.">
      <SectionLabel>Liquid</SectionLabel>
      <Card style={{ paddingHorizontal: 0 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.themes}>
          {THEMES.map((th) => {
            const on = th.id === s.themeId;
            return (
              <Pressable
                key={th.id}
                accessibilityRole="radio"
                accessibilityLabel={`${th.name} liquid`}
                accessibilityState={{ selected: on, checked: on }}
                onPress={() => setTheme(th.id)}
                style={styles.themeItem}
              >
                <View
                  style={[
                    styles.swatchRing,
                    on && { borderColor: th.glow, shadowColor: th.glow, shadowOpacity: 0.7, shadowRadius: 12 },
                  ]}
                >
                  <LiquidSwatch theme={th} size={58} />
                </View>
                <T variant="caption" style={[{ marginTop: 6, textAlign: "center" }, on && { color: palette.text }]}>
                  {th.name}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
        <T variant="caption" style={{ paddingHorizontal: space.lg, marginTop: space.xs }}>
          {theme.name}: {theme.tagline}
        </T>
      </Card>

      <SectionLabel>You two</SectionLabel>
      <Card>
        <T variant="caption">Used when a Face Off coin needs a caller.</T>
        <View style={styles.names}>
          <TextInput
            value={s.yourName}
            onChangeText={setYourName}
            placeholder="Your name"
            placeholderTextColor={palette.faint}
            style={styles.input}
            accessibilityLabel="Your name"
          />
          <Ionicons name="heart" size={16} color={theme.glow} />
          <TextInput
            value={s.partnerName}
            onChangeText={setPartnerName}
            placeholder="Partner"
            placeholderTextColor={palette.faint}
            style={styles.input}
            accessibilityLabel="Partner name"
          />
        </View>
      </Card>

      <SectionLabel>Feel</SectionLabel>
      <Card>
        <Row
          icon="volume-high"
          title="Sound"
          subtitle="Slosh and chime"
          right={<Toggle label="Sound" value={s.soundEnabled} onChange={setSoundEnabled} />}
        />
        <Row
          icon="pulse"
          title="Haptics"
          subtitle="Feel the die hit the glass"
          right={<Toggle label="Haptics" value={s.hapticsEnabled} onChange={setHapticsEnabled} />}
          last
        />
        <T variant="label" style={{ marginTop: space.md }}>
          Shake sensitivity
        </T>
        <View style={{ marginTop: space.sm }}>
          <Segmented
            label="Shake sensitivity"
            value={s.shakeSensitivity}
            onChange={setShakeSensitivity}
            options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
          />
        </View>
        <T variant="caption" style={{ marginTop: 6 }}>
          {SENSITIVITY_HINT[s.shakeSensitivity] ?? ""}
        </T>
      </Card>

      <SectionLabel>Reminders</SectionLabel>
      <Card>
        <Row
          icon="notifications"
          title="Date reminders"
          subtitle="We only ask for permission when you set your first one."
          right={<Toggle label="Date reminders" value={s.notificationsEnabled} onChange={setNotificationsEnabled} />}
          last
        />
        <T variant="label" style={{ marginTop: space.md }}>
          Default reminder
        </T>
        <View style={{ marginTop: space.sm }}>
          <Segmented<ReminderOffset>
            label="Default reminder"
            value={s.defaultReminderOffset}
            onChange={setDefaultReminderOffset}
            options={[
              { value: "none", label: "None" },
              { value: "1h", label: "1 hr" },
              { value: "3h", label: "3 hr" },
              { value: "1d", label: "1 day" },
            ]}
          />
        </View>
      </Card>

      <SectionLabel right={<T variant="caption">{historyItems.length} rolled</T>}>History</SectionLabel>
      <Card>
        {historyItems.length === 0 ? (
          <T variant="caption">Ideas you roll show up here. Switch one off to keep it out of the ball.</T>
        ) : (
          visibleHistory.map((h, i) => {
            const idea = getIdeaById(h.ideaId);
            if (!idea) return null;
            return (
              <Row
                key={h.ideaId}
                title={idea.title}
                subtitle={`${idea.category} · rolled ${h.timesRolled}×`}
                last={i === visibleHistory.length - 1}
                right={
                  <Toggle
                    label={`Keep ${idea.title} in the pool`}
                    value={h.includeInPool}
                    onChange={() => toggleHistoryInclude(h.ideaId)}
                  />
                }
              />
            );
          })
        )}
        {historyItems.length > 8 ? (
          <Button
            label={showAllHistory ? "Show less" : `Show all ${historyItems.length}`}
            variant="ghost"
            size="sm"
            onPress={() => setShowAllHistory((v) => !v)}
          />
        ) : null}
      </Card>

      <SectionLabel right={<T variant="caption">{`${unlocked}/${ACHIEVEMENTS.length}`}</T>}>Achievements</SectionLabel>
      <View style={[styles.progress, { backgroundColor: palette.ghost }]}>
        <View
          style={{
            width: `${(unlocked / ACHIEVEMENTS.length) * 100}%`,
            height: "100%",
            backgroundColor: theme.glow,
            borderRadius: 3,
          }}
        />
      </View>
      <View style={styles.achievements}>
        {ACHIEVEMENTS.map((a) => {
          const got = !!achievements[a.id]?.unlocked;
          return (
            <View
              key={a.id}
              style={[
                styles.ach,
                got && { borderColor: withAlpha(theme.glow, 0.5), backgroundColor: withAlpha(theme.glow, 0.1) },
              ]}
              accessible
              accessibilityLabel={got ? `${a.title}. ${a.flavor ?? ""}` : "Locked achievement"}
            >
              <Ionicons name={(got ? a.icon : "lock-closed") as IconName} size={18} color={got ? theme.glow : palette.faint} />
              <T variant="heading" style={{ fontSize: 14, marginTop: 8 }} numberOfLines={1}>
                {got ? a.title : "???"}
              </T>
              <T variant="caption" numberOfLines={2}>
                {got ? a.flavor : "Keep shaking to find out."}
              </T>
            </View>
          );
        })}
      </View>

      <SectionLabel>About</SectionLabel>
      <Card>
        <T variant="heading">Magic D8 Ball</T>
        <T style={{ marginTop: 4 }}>A modern take on the classic fortune ball, built to settle “what should we do tonight?”</T>
        <Button
          label="Reset everything"
          icon="trash-outline"
          variant="danger"
          size="sm"
          style={{ marginTop: space.lg, alignSelf: "flex-start" }}
          onPress={() =>
            Alert.alert("Reset the app?", "This clears your plans, custom ideas, history and achievements.", [
              { text: "Cancel", style: "cancel" },
              { text: "Reset", style: "destructive", onPress: resetAll },
            ])
          }
        />
      </Card>
    </Screen>
  );
}

/** A tiny window into the ball: the theme's liquid with its die. */
export function LiquidSwatch({ theme, size }: { theme: ThemeTokens; size: number }) {
  const r = size / 2;
  const side = size * 0.62;
  const h = side * (Math.sqrt(3) / 2);
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={`sw-${theme.id}`} cx="50%" cy="45%" r="55%">
          <Stop offset="0" stopColor={theme.liquid[1]} />
          <Stop offset="1" stopColor={theme.liquid[0]} />
        </RadialGradient>
        <RadialGradient id={`swd-${theme.id}`} cx="50%" cy="66%" r="70%">
          <Stop offset="0" stopColor={theme.die[1]} />
          <Stop offset="1" stopColor={theme.die[0]} />
        </RadialGradient>
      </Defs>
      <Circle cx={r} cy={r} r={r} fill="#000" />
      <Circle cx={r} cy={r} r={r * 0.9} fill={`url(#sw-${theme.id})`} />
      <Path
        d={roundedTriangle(side, h, side * 0.08)}
        fill={`url(#swd-${theme.id})`}
        transform={`translate(${r - side / 2} ${r - h * (2 / 3)})`}
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  themes: { paddingHorizontal: space.lg, gap: space.md },
  themeItem: { alignItems: "center", width: 72 },
  swatchRing: { padding: 3, borderRadius: 40, borderWidth: 2, borderColor: "transparent" },
  names: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: space.md },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.hairline,
    backgroundColor: "rgba(228,228,252,0.05)",
    color: palette.text,
    paddingHorizontal: space.md,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  progress: { height: 6, borderRadius: 3, overflow: "hidden", marginBottom: space.md },
  achievements: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  ach: {
    width: "48.5%",
    padding: space.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.hairline,
    backgroundColor: palette.glass,
  },
});
