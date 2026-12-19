import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Share, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";

import MagicBall, { type MagicBallHandle } from "../components/MagicBall";
import FaceOffSheet from "../components/FaceOffSheet";
import SaveDateSheet from "../components/SaveDateSheet";
import { Backdrop, Button, Card, Chip, IconButton, Segmented, T, type IconName } from "../components/ui";
import { useAppStore, type Idea, type ReminderOffset, type RollError } from "../state/store";
import { useTheme } from "../theme/ThemeProvider";
import { palette, radii, space } from "../theme/palette";
import { withAlpha } from "../theme/themes";
import { categoryIcon } from "../data/categories";
import { thresholdForSensitivity } from "../utils/shake";
import { useMotion } from "../hooks/useMotion";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { haptic } from "../audio/haptics";
import { playSfx, preloadSfx } from "../audio/sfx";
import { useAnimatedValue } from "../hooks/useAnimatedValue";

type Result = { kind: "ideas"; ideas: Idea[] } | { kind: "error"; error: RollError } | null;

/** Classic answers repurposed for the moments the ball can't give an idea. */
export const SYSTEM_ANSWERS: Record<RollError | "faceOff", string> = {
  EMPTY_POOL: "Cannot predict now",
  INSUFFICIENT_POOL: "Reply hazy try again",
  faceOff: "This or that?",
};

const THINKING = ["Concentrate…", "The spirits are deciding…", "Swirling the liquid…", "Consulting the stars…"];

/** How long after the reveal starts the die meets the glass. */
export const LANDING_MS = 620;

export default function BallScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const navigation = useNavigation<any>();
  const focused = useIsFocused();
  const reduceMotion = useReduceMotion();

  const roll = useAppStore((s) => s.roll);
  const soundEnabled = useAppStore((s) => s.settings.soundEnabled);
  const hapticsEnabled = useAppStore((s) => s.settings.hapticsEnabled);
  const sensitivity = useAppStore((s) => s.settings.shakeSensitivity);
  const faceOffMode = useAppStore((s) => s.settings.faceOffMode);
  const setFaceOffMode = useAppStore((s) => s.setFaceOffMode);
  const yourName = useAppStore((s) => s.settings.yourName);
  const partnerName = useAppStore((s) => s.settings.partnerName);
  const defaultReminder = useAppStore((s) => s.settings.defaultReminderOffset);
  const recordFaceOff = useAppStore((s) => s.recordFaceOff);
  const savePlan = useAppStore((s) => s.savePlan);
  const excludeIdea = useAppStore((s) => s.excludeIdea);

  const ball = useRef<MagicBallHandle>(null);
  const busy = useRef(false);
  const [phase, setPhase] = useState<"idle" | "shaking" | "revealed">("idle");
  const [result, setResult] = useState<Result>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [answerKey, setAnswerKey] = useState(0);
  const [thinking, setThinking] = useState(THINKING[0]);
  const [saveIdea, setSaveIdea] = useState<Idea | null>(null);
  const [faceOffOpen, setFaceOffOpen] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);

  const panel = useAnimatedValue(0);
  const glow = useAnimatedValue(0);

  useEffect(() => preloadSfx(), []);

  const feedback = useMemo(
    () => ({
      sound: (name: "shake" | "reveal") => {
        if (soundEnabled) playSfx(name);
      },
      haptic: (name: keyof typeof haptic) => {
        if (hapticsEnabled) haptic[name]();
      },
    }),
    [soundEnabled, hapticsEnabled],
  );

  const ask = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setPhase("shaking");
    setDismissed(null);
    setThinking(THINKING[Math.floor(Math.random() * THINKING.length)]);
    panel.setValue(0);

    feedback.sound("shake");
    feedback.haptic("slosh");
    const t1 = setTimeout(() => feedback.haptic("slosh"), 220);
    const t2 = setTimeout(() => feedback.haptic("slosh"), 440);

    await ball.current?.shake();
    clearTimeout(t1);
    clearTimeout(t2);

    const res = roll();
    const next: Result = "error" in res ? { kind: "error", error: res.error } : { kind: "ideas", ideas: res.ideas };
    const text =
      next.kind === "error" ? SYSTEM_ANSWERS[next.error] : next.ideas.length === 2 ? SYSTEM_ANSWERS.faceOff : next.ideas[0].title;

    setResult(next);
    setAnswer(text);
    setAnswerKey((k) => k + 1);
    setPhase("revealed");

    setTimeout(
      () => {
        feedback.haptic(next.kind === "error" ? "warning" : "thunk");
        feedback.sound("reveal");
        glow.setValue(1);
        Animated.timing(glow, { toValue: 0, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
        Animated.spring(panel, { toValue: 1, friction: 9, tension: 60, useNativeDriver: true }).start();
        busy.current = false;
      },
      reduceMotion ? 120 : LANDING_MS,
    );

    AccessibilityInfo.announceForAccessibility?.(
      next.kind === "ideas"
        ? next.ideas.length === 2
          ? `Face off: ${next.ideas[0].title}, or ${next.ideas[1].title}`
          : `Your date idea: ${next.ideas[0].title}`
        : text,
    );
  }, [feedback, glow, panel, reduceMotion, roll]);

  const tilt = useMotion({
    threshold: thresholdForSensitivity(sensitivity),
    onShake: ask,
    tiltEnabled: !reduceMotion,
    active: focused && !saveIdea && !faceOffOpen,
  });

  const ballSize = Math.round(Math.min(width * 0.8, (height - insets.top - insets.bottom) * 0.42, 380));
  const ideas = result?.kind === "ideas" ? result.ideas : [];
  const single = ideas.length === 1 ? ideas[0] : null;

  const share = (idea: Idea) =>
    Share.share({ message: `The Magic D8 Ball has spoken: “${idea.title}”. You in?` }).catch(() => {});

  const notForUs = (idea: Idea) => {
    excludeIdea(idea.id);
    setDismissed(idea.id);
  };

  const onConfirmSave = async (scheduledAtIso: string, reminderOffset: ReminderOffset, notes?: string) => {
    if (!saveIdea) return;
    await savePlan({ idea: saveIdea, scheduledAtIso, reminderOffset, notes });
    feedback.haptic("success");
  };

  const panelStyle = {
    opacity: panel,
    transform: [{ translateY: panel.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
  };

  return (
    <Backdrop intensity={0.1}>
      <View style={[styles.container, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 100 }]}>
        <View style={styles.topBar}>
          <View>
            <T variant="label" style={{ color: palette.mist }}>
              Magic D8 Ball
            </T>
            <T variant="caption">Date night, decided.</T>
          </View>
          <View style={{ width: 204 }}>
            <Segmented
              label="Roll mode"
              value={faceOffMode ? "faceoff" : "one"}
              onChange={(v) => setFaceOffMode(v === "faceoff")}
              options={[
                { value: "one", label: "One idea", icon: "sparkles" },
                { value: "faceoff", label: "Face Off", icon: "git-compare" },
              ]}
            />
          </View>
        </View>

        <View style={styles.stage}>
          {/* Aura behind the ball that flares when the answer lands */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.aura,
              {
                width: ballSize * 1.9,
                height: ballSize * 1.9,
                opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
                transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }],
              },
            ]}
          >
            <Svg width="100%" height="100%">
              <Defs>
                <RadialGradient id="aura" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={theme.glow} stopOpacity="0.34" />
                  <Stop offset="0.45" stopColor={theme.glow} stopOpacity="0.1" />
                  <Stop offset="1" stopColor={theme.glow} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill="url(#aura)" />
            </Svg>
          </Animated.View>

          <MagicBall
            ref={ball}
            size={ballSize}
            answer={answer}
            answerKey={answerKey}
            tilt={tilt}
            reduceMotion={reduceMotion}
            disabled={phase === "shaking"}
            onPress={ask}
            onFingerShake={ask}
          />

          {/* Contact shadow with a faint coloured reflection on the "table" */}
          <Svg width={ballSize * 1.2} height={ballSize * 0.22} style={{ marginTop: -ballSize * 0.05 }} pointerEvents="none">
            <Defs>
              <RadialGradient id="floor" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#000" stopOpacity="0.9" />
                <Stop offset="0.55" stopColor={theme.glow} stopOpacity="0.12" />
                <Stop offset="1" stopColor="#000" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Ellipse cx="50%" cy="40%" rx="42%" ry="30%" fill="url(#floor)" />
          </Svg>
        </View>

        <View style={[styles.bottom, phase !== "revealed" && { justifyContent: "center" }]}>
          {phase !== "revealed" ? (
            <View style={styles.prompt} accessibilityLiveRegion="polite">
              <T variant="title" style={{ textAlign: "center" }}>
                {phase === "shaking" ? thinking : "What should we do?"}
              </T>
              <T style={{ textAlign: "center", marginTop: 6, opacity: phase === "shaking" ? 0 : 1 }}>
                Shake your phone, flick the ball, or tap it.
              </T>
            </View>
          ) : (
            <Animated.View style={[{ width: "100%" }, panelStyle]}>
              {single ? (
                <Card glow>
                  <View style={styles.cardTop}>
                    <Chip label={single.category} icon={categoryIcon(single.category) as IconName} />
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <IconButton icon="share-outline" label="Share this idea" onPress={() => share(single)} />
                      <IconButton
                        icon={dismissed === single.id ? "eye-off" : "thumbs-down-outline"}
                        label={dismissed === single.id ? "Removed from your pool" : "Not for us"}
                        tone={dismissed === single.id ? "accent" : "default"}
                        onPress={() => notForUs(single)}
                      />
                    </View>
                  </View>
                  <T variant="title" style={{ marginTop: space.md }} testID="idea-title">
                    {single.title}
                  </T>
                  {dismissed === single.id ? (
                    <T variant="caption" style={{ marginTop: 6 }}>
                      Got it. This one won’t come up again. You can bring it back in Settings.
                    </T>
                  ) : null}
                  <View style={styles.actions}>
                    <Button label="Save this date" icon="calendar" onPress={() => setSaveIdea(single)} style={{ flex: 1 }} />
                    <Button label="Again" icon="refresh" variant="secondary" onPress={ask} />
                  </View>
                </Card>
              ) : null}

              {ideas.length === 2 ? (
                <Card glow>
                  <T variant="label">Face Off</T>
                  {ideas.map((idea, i) => (
                    <View key={idea.id} style={[styles.option, { borderColor: withAlpha(theme.glow, 0.28) }]}>
                      <View style={[styles.badge, { backgroundColor: withAlpha(theme.glow, 0.18) }]}>
                        <T variant="heading" style={{ color: theme.glow }}>
                          {i === 0 ? "A" : "B"}
                        </T>
                      </View>
                      <T variant="heading" style={{ flex: 1 }} numberOfLines={3}>
                        {idea.title}
                      </T>
                      <IconButton
                        icon="calendar-outline"
                        label={`Save ${idea.title}`}
                        onPress={() => setSaveIdea(idea)}
                        size={36}
                      />
                    </View>
                  ))}
                  <View style={styles.actions}>
                    <Button label="Flip for it" icon="disc" onPress={() => setFaceOffOpen(true)} style={{ flex: 1 }} />
                    <Button label="Again" icon="refresh" variant="secondary" onPress={ask} />
                  </View>
                </Card>
              ) : null}

              {result?.kind === "error" ? (
                <Card>
                  <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
                    <Ionicons name="water-outline" size={20} color={theme.glow} />
                    <T variant="heading">
                      {result.error === "EMPTY_POOL" ? "Your idea pool is empty" : "Face Off needs two ideas"}
                    </T>
                  </View>
                  <T style={{ marginTop: 6 }}>
                    {result.error === "EMPTY_POOL"
                      ? "Turn on a category or add your own ideas, then ask again."
                      : "Add a few more ideas to your pool, or switch back to One idea."}
                  </T>
                  <View style={styles.actions}>
                    <Button
                      label="Open idea pool"
                      icon="options"
                      onPress={() => navigation.navigate("Ideas")}
                      style={{ flex: 1 }}
                    />
                  </View>
                </Card>
              ) : null}
            </Animated.View>
          )}
        </View>
      </View>

      {ideas.length === 2 ? (
        <FaceOffSheet
          visible={faceOffOpen}
          onClose={() => setFaceOffOpen(false)}
          ideas={[ideas[0], ideas[1]]}
          yourName={yourName}
          partnerName={partnerName}
          onWinner={(winner) => {
            recordFaceOff();
            setFaceOffOpen(false);
            setSaveIdea(winner);
          }}
        />
      ) : null}

      <SaveDateSheet
        visible={!!saveIdea}
        title={saveIdea?.title ?? ""}
        defaultReminder={defaultReminder}
        onClose={() => setSaveIdea(null)}
        onConfirm={onConfirmSave}
      />
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: space.xl - 4 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
  aura: { position: "absolute", alignSelf: "center" },
  bottom: { minHeight: 210, justifyContent: "flex-end", alignItems: "center" },
  prompt: { alignItems: "center" },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  actions: { flexDirection: "row", gap: 10, marginTop: space.lg },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: space.md,
    padding: space.md,
    borderRadius: radii.md,
    borderWidth: 1,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  badge: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
});
