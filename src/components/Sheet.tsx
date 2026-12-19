import React, { useEffect, useState } from "react";
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { palette, radii, space } from "../theme/palette";
import { T } from "./ui";
import { useAnimatedValue } from "../hooks/useAnimatedValue";

/** Bottom sheet with a dimmed backdrop and a springy entrance. */
export default function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const t = useAnimatedValue(0);
  const [mounted, setMounted] = useState(visible);
  // Mount as soon as we're asked to show (state adjusted during render, not in an effect).
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      Animated.spring(t, { toValue: 1, friction: 10, tension: 70, useNativeDriver: true }).start();
    } else if (mounted) {
      Animated.timing(t, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() =>
        setMounted(false),
      );
    }
  }, [visible, mounted, t]);

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: t }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.wrap} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              paddingBottom: insets.bottom + space.lg,
              transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [600, 0] }) }],
            },
          ]}
        >
          <View style={styles.grabber} />
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false}>
            <T variant="title" accessibilityRole="header">
              {title}
            </T>
            {subtitle ? (
              <T style={{ marginTop: 4 }} numberOfLines={3}>
                {subtitle}
              </T>
            ) : null}
            <View style={{ marginTop: space.lg }}>{children}</View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(0,0,0,0.66)" },
  wrap: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "92%",
    backgroundColor: palette.ink,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.hairline,
    paddingHorizontal: space.xl - 4,
    paddingTop: space.sm,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  grabber: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: palette.ghost,
    marginBottom: space.md,
  },
});
