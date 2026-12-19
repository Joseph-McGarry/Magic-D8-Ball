import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../theme/ThemeProvider";
import { fonts, palette } from "../theme/palette";
import { withAlpha } from "../theme/themes";
import { haptic } from "../audio/haptics";
import type { IconName } from "../components/ui";

export const TAB_ICONS: Record<string, [IconName, IconName]> = {
  Ball: ["planet", "planet-outline"],
  Plans: ["calendar", "calendar-outline"],
  Ideas: ["water", "water-outline"],
  Settings: ["options", "options-outline"],
};

/** Floating glass tab bar. */
export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const Container = Platform.OS === "ios" ? BlurView : View;
  return (
    <View style={[styles.outer, { bottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <Container
        {...(Platform.OS === "ios" ? { intensity: 40, tint: "dark" as const } : {})}
        style={[styles.bar, Platform.OS !== "ios" && { backgroundColor: "rgba(14,14,20,0.94)" }]}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const label = (options.title ?? route.name) as string;
          const [on, off] = TAB_ICONS[route.name] ?? ["ellipse", "ellipse-outline"];
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              testID={`tab-${route.name}`}
              onPress={() => {
                const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  haptic.tap();
                  navigation.navigate(route.name, route.params);
                }
              }}
              style={styles.item}
            >
              <View style={[styles.pill, focused && { backgroundColor: withAlpha(theme.glow, 0.18) }]}>
                <Ionicons name={focused ? on : off} size={21} color={focused ? theme.glow : palette.faint} />
              </View>
              <Text style={[styles.label, { color: focused ? palette.text : palette.faint }]}>{label}</Text>
            </Pressable>
          );
        })}
      </Container>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { position: "absolute", left: 16, right: 16, alignItems: "center" },
  bar: {
    flexDirection: "row",
    width: "100%",
    maxWidth: 520,
    borderRadius: 28,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.hairline,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  item: { flex: 1, alignItems: "center", gap: 2 },
  pill: { width: 52, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  label: { fontFamily: fonts.medium, fontSize: 11 },
});
