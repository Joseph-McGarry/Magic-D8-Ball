import { useEffect } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useAppStore } from "../state/store";
import { useTheme } from "../theme/ThemeProvider";
import { palette, radii, space } from "../theme/palette";
import { withAlpha } from "../theme/themes";
import { T, type IconName } from "./ui";
import { useAnimatedValue } from "../hooks/useAnimatedValue";

export default function AchievementToast() {
  const toast = useAppStore((s) => s.lastAchievementToast);
  const clear = useAppStore((s) => s.clearAchievementToast);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const t = useAnimatedValue(0);

  useEffect(() => {
    if (!toast) return;
    t.setValue(0);
    Animated.spring(t, { toValue: 1, friction: 8, tension: 80, useNativeDriver: true }).start();
    const id = setTimeout(() => {
      Animated.timing(t, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => clear());
    }, 3200);
    return () => clearTimeout(id);
  }, [toast, clear, t]);

  if (!toast) return null;

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.wrap,
        {
          top: insets.top + space.sm,
          opacity: t,
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
        },
      ]}
    >
      <View style={[styles.card, { borderColor: withAlpha(theme.glow, 0.6), shadowColor: theme.glow }]}>
        <View style={[styles.icon, { backgroundColor: withAlpha(theme.glow, 0.18) }]}>
          <Ionicons name={toast.icon as IconName} size={20} color={theme.glow} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="label">Achievement unlocked</T>
          <T variant="heading">{toast.title}</T>
          {toast.flavor ? <T variant="caption">{toast.flavor}</T> : null}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: space.lg, right: space.lg, zIndex: 100 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    backgroundColor: palette.ink,
    shadowOpacity: 0.45,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
