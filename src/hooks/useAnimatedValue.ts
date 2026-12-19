import { useState } from "react";
import { Animated } from "react-native";

/**
 * A stable Animated.Value for the component's lifetime. React Native ships its own
 * `useAnimatedValue`, but react-native-web doesn't, so the app uses this one everywhere.
 */
export function useAnimatedValue(initial: number) {
  const [value] = useState(() => new Animated.Value(initial));
  return value;
}
