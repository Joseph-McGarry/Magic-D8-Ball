/**
 * Small design-system primitives shared by every screen.
 */
import React, { useEffect } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type ScrollViewProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../theme/ThemeProvider";
import { fonts, palette, radii, space } from "../theme/palette";
import { withAlpha } from "../theme/themes";
import { haptic } from "../audio/haptics";
import { useAnimatedValue } from "../hooks/useAnimatedValue";

export type IconName = keyof typeof Ionicons.glyphMap;

/* ------------------------------------------------------------------ Text */

type Variant = "display" | "title" | "heading" | "body" | "caption" | "label";

const TEXT: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 38, letterSpacing: -0.8, color: palette.text },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 29, letterSpacing: -0.4, color: palette.text },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, color: palette.text },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: palette.mist },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: palette.faint },
  label: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.6, color: palette.faint },
};

export function T({ variant = "body", style, children, ...rest }: TextProps & { variant?: Variant }) {
  return (
    <Text {...rest} style={[TEXT[variant], variant === "label" && styles.upper, style]}>
      {children}
    </Text>
  );
}

/* --------------------------------------------------------------- Screens */

/** Deep obsidian backdrop with a faint wash of the current liquid colour from above. */
export function Backdrop({ children, intensity = 0.16 }: { children?: React.ReactNode; intensity?: number }) {
  const theme = useTheme();
  return (
    <View style={styles.fill}>
      <LinearGradient
        colors={[withAlpha(theme.glow, intensity), palette.obsidian, palette.void]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

export function Screen({
  title,
  subtitle,
  right,
  children,
  contentContainerStyle,
  ...scroll
}: ScrollViewProps & { title: string; subtitle?: string; right?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Backdrop>
      <ScrollView
        {...scroll}
        contentContainerStyle={[
          { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + 120, paddingHorizontal: space.xl - 4 },
          contentContainerStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <T variant="display" accessibilityRole="header">
              {title}
            </T>
            {subtitle ? <T style={{ marginTop: 6 }}>{subtitle}</T> : null}
          </View>
          {right}
        </View>
        {children}
      </ScrollView>
    </Backdrop>
  );
}

export function Card({ children, style, glow }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; glow?: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        glow && { borderColor: withAlpha(theme.glow, 0.45), shadowColor: theme.glow, shadowOpacity: 0.35, shadowRadius: 24 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionLabel({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <T variant="label" accessibilityRole="header">
        {children}
      </T>
      {right}
    </View>
  );
}

/* --------------------------------------------------------------- Buttons */

type ButtonProps = Omit<PressableProps, "style" | "children"> & {
  label: string;
  icon?: IconName;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "sm";
  style?: StyleProp<ViewStyle>;
  /** Fires a light haptic tick on press (default true) */
  haptics?: boolean;
};

export function Button({
  label,
  icon,
  variant = "primary",
  size = "md",
  style,
  haptics = true,
  onPress,
  disabled,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const scale = useAnimatedValue(1);
  const to = (v: number) => Animated.spring(scale, { toValue: v, friction: 6, tension: 260, useNativeDriver: true }).start();

  const bg =
    variant === "primary"
      ? theme.glow
      : variant === "danger"
        ? withAlpha(palette.danger, 0.14)
        : variant === "secondary"
          ? "rgba(228,228,252,0.08)"
          : "transparent";
  const fg = variant === "primary" ? theme.onGlow : variant === "danger" ? palette.danger : palette.text;
  const border =
    variant === "secondary" ? palette.hairline : variant === "danger" ? withAlpha(palette.danger, 0.4) : "transparent";

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPressIn={() => to(0.96)}
        onPressOut={() => to(1)}
        onPress={(e) => {
          if (haptics) haptic.tap();
          onPress?.(e);
        }}
        style={[
          styles.button,
          size === "sm" && styles.buttonSm,
          { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.4 : 1 },
          variant === "primary" && {
            shadowColor: theme.glow,
            shadowOpacity: 0.5,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 6 },
          },
        ]}
        {...rest}
      >
        {icon ? <Ionicons name={icon} size={size === "sm" ? 15 : 18} color={fg} /> : null}
        <Text style={[styles.buttonText, size === "sm" && styles.buttonTextSm, { color: fg }]} numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  tone = "default",
  size = 40,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: "default" | "accent" | "danger";
  size?: number;
}) {
  const theme = useTheme();
  const color = tone === "accent" ? theme.glow : tone === "danger" ? palette.danger : palette.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, borderRadius: size / 2, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={icon} size={size * 0.48} color={color} />
    </Pressable>
  );
}

/* ---------------------------------------------------------------- Inputs */

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const theme = useTheme();
  const t = useAnimatedValue(value ? 1 : 0);
  useEffect(() => {
    Animated.timing(t, {
      toValue: value ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [t, value]);
  const track = t.interpolate({ inputRange: [0, 1], outputRange: ["rgba(228,228,252,0.14)", theme.glow] });
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [2, 22] });
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={8}
      onPress={() => {
        haptic.tap();
        onChange(!value);
      }}
    >
      <Animated.View style={[styles.track, { backgroundColor: track }]}>
        <Animated.View style={[styles.knob, { transform: [{ translateX: x }] }]} />
      </Animated.View>
    </Pressable>
  );
}

export function Segmented<V extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: V; label: string; icon?: IconName }[];
  value: V;
  onChange: (v: V) => void;
  label: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.segmented} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on, checked: on }}
            onPress={() => {
              if (!on) haptic.tap();
              onChange(o.value);
            }}
            style={[
              styles.segment,
              on && { backgroundColor: withAlpha(theme.glow, 0.2), borderColor: withAlpha(theme.glow, 0.6) },
            ]}
          >
            {o.icon ? <Ionicons name={o.icon} size={14} color={on ? palette.text : palette.faint} /> : null}
            <Text style={[styles.segmentText, { color: on ? palette.text : palette.faint }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Row({
  icon,
  title,
  subtitle,
  right,
  onPress,
  last,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const theme = useTheme();
  const body = (
    <View style={[styles.row, !last && styles.rowDivider]}>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: withAlpha(theme.glow, 0.14) }]}>
          <Ionicons name={icon} size={17} color={theme.glow} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <T variant="heading" style={{ fontSize: 15 }}>
          {title}
        </T>
        {subtitle ? <T variant="caption">{subtitle}</T> : null}
      </View>
      {right}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

export function Chip({
  label,
  icon,
  on = true,
  onPress,
}: {
  label: string;
  icon?: IconName;
  on?: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const content = (
    <View
      style={[styles.chip, on ? { backgroundColor: withAlpha(theme.glow, 0.16), borderColor: withAlpha(theme.glow, 0.5) } : null]}
    >
      {icon ? <Ionicons name={icon} size={13} color={on ? theme.glow : palette.faint} /> : null}
      <Text style={[styles.chipText, { color: on ? palette.text : palette.faint }]}>{label}</Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: palette.void },
  upper: { textTransform: "uppercase" },
  headerRow: { flexDirection: "row", alignItems: "flex-end", marginBottom: space.xl },
  card: {
    backgroundColor: palette.glass,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.hairline,
    padding: space.lg,
    shadowOffset: { width: 0, height: 10 },
  },
  sectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: space.xl,
    marginBottom: space.sm + 2,
    paddingHorizontal: 4,
  },
  button: {
    minHeight: 52,
    paddingHorizontal: 20,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonSm: { minHeight: 38, paddingHorizontal: 14 },
  buttonText: { fontFamily: fonts.semibold, fontSize: 16, letterSpacing: 0.2 },
  buttonTextSm: { fontSize: 14 },
  iconButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(228,228,252,0.07)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.hairline,
  },
  track: { width: 48, height: 28, borderRadius: 14, justifyContent: "center" },
  knob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: palette.pearl,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: "rgba(228,228,252,0.06)",
    borderRadius: radii.pill,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "transparent",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 8,
  },
  segmentText: { fontFamily: fonts.semibold, fontSize: 13 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.hairline },
  rowIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.hairline,
    backgroundColor: "rgba(228,228,252,0.04)",
  },
  chipText: { fontFamily: fonts.medium, fontSize: 13 },
});
