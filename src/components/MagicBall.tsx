import React, { useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

import { useTheme } from "../theme/ThemeProvider";
import { fonts, palette } from "../theme/palette";
import { withAlpha } from "../theme/themes";
import { layoutDieText } from "../utils/dieText";
import { createReversalDetector } from "../utils/shake";
import { useAnimatedValue } from "../hooks/useAnimatedValue";

export type MagicBallHandle = {
  /** Plays the shake and resolves when the ball has settled. */
  shake: () => Promise<void>;
  /** Turns the ball back to the "8" side. */
  showEight: () => void;
};

type Props = {
  size: number;
  /** Text on the die. When it changes (or `answerKey` does) the die floats up again. */
  answer: string | null;
  answerKey: number;
  /** Device tilt, -1..1 on each axis, used to move the highlight like real light. */
  tilt?: Animated.ValueXY;
  reduceMotion?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  /** Called when someone shakes the ball with a finger (quick back-and-forth drag). */
  onFingerShake?: () => void;
  accessibilityHint?: string;
  ref?: React.Ref<MagicBallHandle>;
};

const SHAKE_FRAMES = [0, 0.1, 0.24, 0.38, 0.52, 0.66, 0.8, 0.92, 1];
const SHAKE_X = [0, -18, 16, -14, 11, -8, 5, -2, 0];
const SHAKE_ROT = ["0deg", "-7deg", "6deg", "-5deg", "4deg", "-3deg", "2deg", "-1deg", "0deg"];

export default function MagicBall({
  size,
  answer,
  answerKey,
  tilt,
  reduceMotion = false,
  disabled,
  onPress,
  onFingerShake,
  accessibilityHint = "Double tap to ask the ball for a date idea",
  ref,
}: Props) {
  const theme = useTheme();
  const R = size / 2;
  const windowR = R * 0.62;
  const liquidR = windowR * 0.88;
  const side = liquidR * 1.66;
  const triH = side * (Math.sqrt(3) / 2);

  // Animated values
  const shakeT = useAnimatedValue(0);
  const flip = useAnimatedValue(0); // 0 = "8" side, 1 = window side
  const die = useAnimatedValue(0); // 0 = sunk, 1 = pressed to the glass
  const dieSpin = useAnimatedValue(0);
  const text = useAnimatedValue(0);
  const drag = useState(() => new Animated.ValueXY({ x: 0, y: 0 }))[0];
  const flipped = useRef(false);

  useImperativeHandle(
    ref,
    () => ({
      shake: () =>
        new Promise<void>((resolve) => {
          Animated.parallel([
            Animated.timing(die, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(text, { toValue: 0, duration: 120, useNativeDriver: true }),
          ]).start();
          if (reduceMotion) {
            setTimeout(resolve, 240);
            return;
          }
          shakeT.setValue(0);
          Animated.timing(shakeT, { toValue: 1, duration: 720, easing: Easing.linear, useNativeDriver: true }).start(() =>
            resolve(),
          );
        }),
      showEight: () => {
        flipped.current = false;
        Animated.timing(flip, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
        Animated.timing(die, { toValue: 0, duration: 200, useNativeDriver: true }).start();
      },
    }),
    [die, flip, reduceMotion, shakeT, text],
  );

  // Reveal: turn the ball over (first time) and let the die float up to the glass.
  useEffect(() => {
    if (!answer) return;
    const turnOver = flipped.current
      ? Animated.delay(0)
      : Animated.timing(flip, {
          toValue: 1,
          duration: reduceMotion ? 1 : 560,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        });
    flipped.current = true;
    die.setValue(0);
    text.setValue(0);
    dieSpin.setValue(reduceMotion ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5));

    const rise = reduceMotion
      ? Animated.timing(die, { toValue: 1, duration: 200, useNativeDriver: true })
      : Animated.parallel([
          Animated.spring(die, { toValue: 1, friction: 7, tension: 26, useNativeDriver: true }),
          Animated.spring(dieSpin, { toValue: 0, friction: 6, tension: 18, useNativeDriver: true }),
        ]);

    const anim = Animated.sequence([
      turnOver,
      Animated.parallel([
        rise,
        Animated.sequence([
          Animated.delay(reduceMotion ? 0 : 380),
          Animated.timing(text, { toValue: 1, duration: 360, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        ]),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [answer, answerKey, die, dieSpin, flip, reduceMotion, text]);

  // Bubbles drifting through the liquid.
  const bubbles = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        x: (((i * 37) % 100) / 100 - 0.5) * liquidR * 1.4,
        r: 1.2 + ((i * 13) % 5) * 0.5,
        duration: 3200 + ((i * 777) % 2400),
        delay: (i * 530) % 2600,
        v: new Animated.Value(0),
      })),
    [liquidR],
  );
  useEffect(() => {
    if (reduceMotion) return;
    const loops = bubbles.map((b) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(b.delay),
          Animated.timing(b.v, { toValue: 1, duration: b.duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(b.v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [bubbles, reduceMotion]);

  // Finger shake: drag the ball around; three sharp reversals count as a shake.
  const onFingerShakeRef = useRef(onFingerShake);
  const disabledRef = useRef(disabled);
  useEffect(() => {
    onFingerShakeRef.current = onFingerShake;
    disabledRef.current = disabled;
  }, [onFingerShake, disabled]);
  // The responder callbacks only run on touch events, never during render; the compiler can't see that.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const detector = createReversalDetector();
    const rubber = (d: number) => (d * 0.5) / (1 + Math.abs(d) / 260);
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
      onPanResponderGrant: () => detector.reset(0),
      onPanResponderMove: (_e, g) => {
        drag.setValue({ x: rubber(g.dx), y: rubber(g.dy) });
        if (detector.push(g.dx, Date.now()) && !disabledRef.current) onFingerShakeRef.current?.();
      },
      onPanResponderRelease: () =>
        Animated.spring(drag, { toValue: { x: 0, y: 0 }, friction: 4, tension: 60, useNativeDriver: true }).start(),
      onPanResponderTerminate: () =>
        Animated.spring(drag, { toValue: { x: 0, y: 0 }, friction: 5, useNativeDriver: true }).start(),
    });
  });

  // Interpolations
  const shakeX = shakeT.interpolate({ inputRange: SHAKE_FRAMES, outputRange: SHAKE_X });
  const shakeRot = shakeT.interpolate({ inputRange: SHAKE_FRAMES, outputRange: SHAKE_ROT });
  const faceY = flip.interpolate({ inputRange: [0, 1], outputRange: [0, -R * 0.95] });
  const faceScaleY = flip.interpolate({ inputRange: [0, 1], outputRange: [1, 0.15] });
  const faceOpacity = flip.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.4, 0] });
  const windowY = flip.interpolate({ inputRange: [0, 1], outputRange: [R * 0.95, 0] });
  const windowScaleY = flip.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] });
  const windowOpacity = flip.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.6, 1] });
  const dieScale = die.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });
  const dieY = die.interpolate({ inputRange: [0, 1], outputRange: [liquidR * 0.35, 0] });
  const dieOpacity = die.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0.55, 1] });
  const dieRotate = dieSpin.interpolate({ inputRange: [-1, 1], outputRange: ["-38deg", "38deg"] });
  const tiltX = tilt ? tilt.x.interpolate({ inputRange: [-1, 1], outputRange: [R * 0.1, -R * 0.1] }) : 0;
  const tiltY = tilt ? tilt.y.interpolate({ inputRange: [-1, 1], outputRange: [-R * 0.1, R * 0.1] }) : 0;
  const bodyTiltX = tilt ? tilt.x.interpolate({ inputRange: [-1, 1], outputRange: [-5, 5] }) : 0;

  const layout = useMemo(
    () => layoutDieText(answer ?? "", { side, maxFontSize: side * 0.2, minFontSize: Math.max(8, side * 0.07) }),
    [answer, side],
  );

  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ids = useMemo(() => {
    const k = uid;
    return {
      body: `b${k}`,
      rim: `r${k}`,
      disc: `d${k}`,
      ring: `g${k}`,
      liquid: `l${k}`,
      die: `f${k}`,
      spec: `s${k}`,
      vig: `v${k}`,
      hot: `h${k}`,
    };
  }, [uid]);

  return (
    <Animated.View
      {...pan.panHandlers}
      style={{
        width: size,
        height: size,
        transform: [
          { translateX: drag.x },
          { translateY: drag.y },
          { translateX: shakeX },
          { translateX: bodyTiltX },
          { rotate: shakeRot },
        ],
      }}
    >
      <Pressable
        testID="magic-ball"
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={answer ? `Magic 8 Ball. It says: ${answer}` : "Magic 8 Ball"}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: !!disabled, busy: !!disabled }}
        style={StyleSheet.absoluteFill}
      >
        {/* Shell */}
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id={ids.body} cx="38%" cy="30%" r="75%">
              <Stop offset="0" stopColor="#3B3B48" />
              <Stop offset="0.28" stopColor="#17171F" />
              <Stop offset="0.7" stopColor="#060608" />
              <Stop offset="1" stopColor="#000000" />
            </RadialGradient>
            <RadialGradient id={ids.rim} cx="40%" cy="36%" r="66%">
              <Stop offset="0.7" stopColor={theme.glow} stopOpacity="0" />
              <Stop offset="0.93" stopColor={theme.glow} stopOpacity="0.3" />
              <Stop offset="1" stopColor={theme.glow} stopOpacity="0.08" />
            </RadialGradient>
          </Defs>
          <Circle cx={R} cy={R} r={R} fill={`url(#${ids.body})`} />
          {/* Coloured bounce light from the liquid, low and to the right */}
          <Circle cx={R} cy={R} r={R} fill={`url(#${ids.rim})`} />
          <Circle cx={R} cy={R} r={R - 0.75} fill="none" stroke={palette.highlight} strokeOpacity={0.08} strokeWidth={1.5} />
        </Svg>

        {/* Face and window, clipped to the sphere so they slide around its curve */}
        <View style={[StyleSheet.absoluteFill, { borderRadius: R, overflow: "hidden" }]} pointerEvents="none">
          <Animated.View
            style={[styles.center, { opacity: faceOpacity, transform: [{ translateY: faceY }, { scaleY: faceScaleY }] }]}
          >
            <EightDisc radius={R * 0.47} id={ids.disc} />
          </Animated.View>

          <Animated.View
            style={[styles.center, { opacity: windowOpacity, transform: [{ translateY: windowY }, { scaleY: windowScaleY }] }]}
          >
            <View style={{ width: windowR * 2, height: windowR * 2 }}>
              <Svg width={windowR * 2} height={windowR * 2} style={StyleSheet.absoluteFill}>
                <Defs>
                  <LinearGradient id={ids.ring} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#2C2C38" />
                    <Stop offset="0.5" stopColor="#050507" />
                    <Stop offset="1" stopColor="#3A3A48" />
                  </LinearGradient>
                  <RadialGradient id={ids.liquid} cx="50%" cy="46%" r="55%">
                    <Stop offset="0" stopColor={theme.liquid[1]} />
                    <Stop offset="1" stopColor={theme.liquid[0]} />
                  </RadialGradient>
                </Defs>
                <Circle cx={windowR} cy={windowR} r={windowR} fill={`url(#${ids.ring})`} />
                <Circle cx={windowR} cy={windowR} r={windowR * 0.93} fill="#000" />
                <Circle cx={windowR} cy={windowR} r={liquidR} fill={`url(#${ids.liquid})`} />
              </Svg>

              {/* Bubbles */}
              {bubbles.map((b, i) => (
                <Animated.View
                  key={i}
                  style={{
                    position: "absolute",
                    left: windowR + b.x - b.r,
                    top: windowR - b.r,
                    width: b.r * 2,
                    height: b.r * 2,
                    borderRadius: b.r,
                    backgroundColor: withAlpha(theme.die[1], 0.5),
                    opacity: b.v.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 0.6, 0.4, 0] }),
                    transform: [
                      { translateY: b.v.interpolate({ inputRange: [0, 1], outputRange: [liquidR * 0.85, -liquidR * 0.85] }) },
                    ],
                  }}
                />
              ))}

              {/* The die */}
              <Animated.View
                testID="magic-ball-die"
                style={{
                  position: "absolute",
                  left: windowR - side / 2,
                  top: windowR - triH * (2 / 3),
                  width: side,
                  height: triH,
                  opacity: dieOpacity,
                  transform: [{ translateY: dieY }, { scale: dieScale }, { rotate: dieRotate }],
                }}
              >
                <Svg width={side} height={triH} style={StyleSheet.absoluteFill}>
                  <Defs>
                    <RadialGradient id={ids.die} cx="50%" cy="66%" r="70%">
                      <Stop offset="0" stopColor={theme.die[1]} />
                      <Stop offset="0.75" stopColor={theme.die[0]} />
                      <Stop offset="1" stopColor={theme.die[0]} stopOpacity="0.7" />
                    </RadialGradient>
                  </Defs>
                  <Path d={roundedTriangle(side, triH, side * 0.07)} fill={`url(#${ids.die})`} />
                  <Path
                    d={roundedTriangle(side, triH, side * 0.07)}
                    fill="none"
                    stroke={palette.highlight}
                    strokeOpacity={0.18}
                    strokeWidth={1}
                  />
                </Svg>
                <Animated.View style={[StyleSheet.absoluteFill, { opacity: text }]}>
                  <View style={{ position: "absolute", top: layout.top, left: 0, right: 0 }}>
                    {layout.lines.map((line, i) => (
                      <Text
                        key={`${i}-${line}`}
                        allowFontScaling={false}
                        style={[
                          styles.dieText,
                          {
                            fontSize: layout.fontSize,
                            lineHeight: layout.lineHeight,
                            textShadowColor: withAlpha(theme.die[1], 0.9),
                          },
                        ]}
                      >
                        {line}
                      </Text>
                    ))}
                  </View>
                </Animated.View>
              </Animated.View>

              {/* Depth: the liquid darkens toward the edge of the glass */}
              <Svg width={windowR * 2} height={windowR * 2} style={StyleSheet.absoluteFill} pointerEvents="none">
                <Defs>
                  <RadialGradient id={ids.vig} cx="50%" cy="50%" r="50%">
                    <Stop offset="0.62" stopColor="#000" stopOpacity="0" />
                    <Stop offset="0.86" stopColor="#000" stopOpacity="0.55" />
                    <Stop offset="0.93" stopColor="#000" stopOpacity="0.9" />
                    <Stop offset="1" stopColor="#000" stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Circle cx={windowR} cy={windowR} r={windowR} fill={`url(#${ids.vig})`} />
                {/* glass glint */}
                <Ellipse
                  cx={windowR * 0.72}
                  cy={windowR * 0.5}
                  rx={windowR * 0.28}
                  ry={windowR * 0.1}
                  fill={palette.highlight}
                  fillOpacity={0.1}
                  transform={`rotate(-28 ${windowR * 0.72} ${windowR * 0.5})`}
                />
              </Svg>
            </View>
          </Animated.View>
        </View>

        {/* Specular highlight that drifts with the phone's tilt */}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { transform: [{ translateX: tiltX }, { translateY: tiltY }] }]}
        >
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id={ids.spec} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={palette.highlight} stopOpacity="0.55" />
                <Stop offset="0.55" stopColor={palette.highlight} stopOpacity="0.12" />
                <Stop offset="1" stopColor={palette.highlight} stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id={ids.hot} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
                <Stop offset="0.5" stopColor={palette.highlight} stopOpacity="0.55" />
                <Stop offset="1" stopColor={palette.highlight} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Ellipse
              cx={R * 0.62}
              cy={R * 0.42}
              rx={R * 0.42}
              ry={R * 0.24}
              fill={`url(#${ids.spec})`}
              transform={`rotate(-32 ${R * 0.62} ${R * 0.42})`}
            />
            <Ellipse
              cx={R * 0.56}
              cy={R * 0.37}
              rx={R * 0.085}
              ry={R * 0.06}
              fill={`url(#${ids.hot})`}
              transform={`rotate(-32 ${R * 0.56} ${R * 0.37})`}
            />
          </Svg>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/** The white "8" disc, drawn as two rings so it never depends on a font. */
export function EightDisc({ radius, id }: { radius: number; id: string }) {
  // A little padding so anti-aliased edges are never clipped by the canvas.
  const pad = 2;
  const d = radius * 2 + pad * 2;
  const c = radius + pad;
  const stroke = radius * 0.16;
  return (
    <Svg width={d} height={d}>
      <Defs>
        <RadialGradient id={id} cx="40%" cy="35%" r="70%">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.7" stopColor={palette.pearl} />
          <Stop offset="1" stopColor="#B9B9CC" />
        </RadialGradient>
      </Defs>
      <Circle cx={c} cy={c} r={radius} fill={`url(#${id})`} />
      <Ellipse
        cx={c}
        cy={c - radius * 0.27}
        rx={radius * 0.25}
        ry={radius * 0.22}
        fill="none"
        stroke="#0A0A0F"
        strokeWidth={stroke}
      />
      <Ellipse
        cx={c}
        cy={c + radius * 0.25}
        rx={radius * 0.3}
        ry={radius * 0.27}
        fill="none"
        stroke="#0A0A0F"
        strokeWidth={stroke}
      />
    </Svg>
  );
}

/** Path for an upward-pointing triangle with softened corners. */
export function roundedTriangle(w: number, h: number, r: number) {
  const pts = [
    [w / 2, 0],
    [w, h],
    [0, h],
  ];
  const lerp = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const len = Math.hypot(w / 2, h);
  const t = Math.min(0.4, r / len);
  let d = "";
  for (let i = 0; i < 3; i++) {
    const prev = pts[(i + 2) % 3];
    const cur = pts[i];
    const next = pts[(i + 1) % 3];
    const a = lerp(cur, prev, t);
    const b = lerp(cur, next, t);
    d += `${i === 0 ? "M" : "L"}${a[0].toFixed(2)} ${a[1].toFixed(2)} Q${cur[0].toFixed(2)} ${cur[1].toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)} `;
  }
  return `${d}Z`;
}

const styles = StyleSheet.create({
  center: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  dieText: {
    color: "#FFFFFF",
    fontFamily: fonts.dieBold,
    textAlign: "center",
    letterSpacing: 0.6,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
});
