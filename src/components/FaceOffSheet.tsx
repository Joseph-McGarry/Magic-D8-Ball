import { useState } from "react";
import { useOpenSession } from "../hooks/useOpenSession";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import Sheet from "./Sheet";
import { Button, T } from "./ui";
import { useTheme } from "../theme/ThemeProvider";
import { fonts, palette, radii, space } from "../theme/palette";
import { withAlpha } from "../theme/themes";
import { coinFlip, fiftyFifty } from "../utils/random";
import { haptic } from "../audio/haptics";
import type { Idea } from "../state/types";
import { useAnimatedValue } from "../hooks/useAnimatedValue";

type Phase = "idle" | "call" | "flip" | "result";
type Side = "heads" | "tails";

/** Settles a Face Off: one of you calls it, the coin decides. Heads is idea A, tails is idea B. */
type Props = {
  visible: boolean;
  onClose: () => void;
  ideas: [Idea, Idea];
  yourName: string;
  partnerName: string;
  onWinner: (winner: Idea) => void;
};

export default function FaceOffSheet(props: Props) {
  const session = useOpenSession(props.visible);
  return (
    <Sheet
      visible={props.visible}
      onClose={props.onClose}
      title="Face Off"
      subtitle="Heads is A, tails is B. One of you calls it."
    >
      <FaceOff key={session} {...props} />
    </Sheet>
  );
}

function FaceOff({ ideas, yourName, partnerName, onWinner }: Props) {
  const theme = useTheme();
  const [phase, setPhase] = useState<Phase>("idle");
  const [caller, setCaller] = useState("");
  const [call, setCall] = useState<Side | null>(null);
  const [result, setResult] = useState<Side | null>(null);
  const spin = useAnimatedValue(0);
  const lift = useAnimatedValue(0);

  const start = () => {
    setCaller(fiftyFifty(yourName.trim() || "Player 1", partnerName.trim() || "Player 2"));
    setPhase("call");
    haptic.tap();
  };

  const flip = (c: Side) => {
    setCall(c);
    setPhase("flip");
    const outcome = coinFlip();
    spin.setValue(0);
    lift.setValue(0);
    Animated.parallel([
      Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(lift, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(lift, { toValue: 0, duration: 520, easing: Easing.bounce, useNativeDriver: true }),
      ]),
    ]).start(() => {
      setResult(outcome);
      setPhase("result");
      haptic.thunk();
    });
  };

  // Squash on the X axis to fake the coin turning; works on every platform.
  const scaleX = spin.interpolate({
    inputRange: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
    outputRange: [1, 0.05, 1, 0.05, 1, 0.05, 1, 0.05, 1, 0.3, 1],
  });
  const translateY = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -60] });

  const winner = result ? (result === "heads" ? ideas[0] : ideas[1]) : null;
  const callerWon = result && call ? result === call : null;
  const coinLabel = phase === "result" && result ? (result === "heads" ? "A" : "B") : phase === "flip" ? "" : "8";

  return (
    <>
      {ideas.map((idea, i) => (
        <View
          key={idea.id}
          style={[
            styles.option,
            winner?.id === idea.id && { borderColor: theme.glow, backgroundColor: withAlpha(theme.glow, 0.12) },
          ]}
        >
          <T variant="heading" style={{ color: theme.glow, width: 22 }}>
            {i === 0 ? "A" : "B"}
          </T>
          <T variant="heading" style={{ flex: 1 }}>
            {idea.title}
          </T>
        </View>
      ))}

      <View style={styles.coinStage}>
        <Pressable
          onPress={start}
          disabled={phase !== "idle"}
          accessibilityRole="button"
          accessibilityLabel="Coin. Tap to pick who calls it"
        >
          <Animated.View style={{ transform: [{ translateY }, { scaleX }] }}>
            <Svg width={128} height={128}>
              <Defs>
                <RadialGradient id="coin" cx="38%" cy="30%" r="75%">
                  <Stop offset="0" stopColor="#3B3B48" />
                  <Stop offset="0.5" stopColor="#111117" />
                  <Stop offset="1" stopColor="#000" />
                </RadialGradient>
              </Defs>
              <Circle cx={64} cy={64} r={62} fill="url(#coin)" stroke={withAlpha(theme.glow, 0.7)} strokeWidth={2} />
              <Circle cx={64} cy={64} r={34} fill={palette.pearl} />
            </Svg>
            <View style={styles.coinLabel} pointerEvents="none">
              <Text style={styles.coinText} allowFontScaling={false}>
                {coinLabel}
              </Text>
            </View>
          </Animated.View>
        </Pressable>
      </View>

      <View style={{ minHeight: 120 }} accessibilityLiveRegion="polite">
        {phase === "idle" ? <T style={{ textAlign: "center" }}>Tap the coin and we’ll pick who calls it.</T> : null}
        {phase === "call" ? (
          <>
            <T variant="heading" style={{ textAlign: "center" }}>
              {caller}, call it in the air.
            </T>
            <View style={styles.actions}>
              <Button label="Heads" style={{ flex: 1 }} onPress={() => flip("heads")} />
              <Button label="Tails" variant="secondary" style={{ flex: 1 }} onPress={() => flip("tails")} />
            </View>
          </>
        ) : null}
        {phase === "flip" ? <T style={{ textAlign: "center" }}>In the air…</T> : null}
        {phase === "result" && winner ? (
          <>
            <T variant="heading" style={{ textAlign: "center" }} testID="faceoff-result">
              {result === "heads" ? "Heads" : "Tails"}. {callerWon ? `${caller} called it.` : `${caller} missed.`}
            </T>
            <T style={{ textAlign: "center", marginTop: 4 }}>It’s {winner.title}.</T>
            <View style={styles.actions}>
              <Button label="Save the winner" icon="calendar" style={{ flex: 1 }} onPress={() => onWinner(winner)} />
            </View>
          </>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: space.md,
    marginBottom: space.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.hairline,
  },
  coinStage: { alignItems: "center", paddingVertical: space.xl },
  coinLabel: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  coinText: { fontFamily: fonts.bold, fontSize: 38, color: "#0A0A0F" },
  actions: { flexDirection: "row", gap: 10, marginTop: space.lg },
});
