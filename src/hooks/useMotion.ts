import { useEffect, useRef, useState } from "react";
import { Animated, Platform } from "react-native";
import { Accelerometer } from "expo-sensors";
import { magnitude } from "../utils/shake";

type Options = {
  /** Acceleration (g) that counts as a shake */
  threshold: number;
  onShake: () => void;
  /** Turn off the tilt-driven highlight (reduce motion) */
  tiltEnabled?: boolean;
  /** Pause listening, e.g. while the screen is not focused */
  active?: boolean;
};

const COOLDOWN_MS = 1200;

/**
 * One accelerometer subscription that does two jobs: detects shakes, and feeds a
 * smoothed tilt (-1..1) so the ball's highlight moves like real light as you tilt the phone.
 */
export function useMotion({ threshold, onShake, tiltEnabled = true, active = true }: Options) {
  const tilt = useState(() => new Animated.ValueXY({ x: 0, y: 0 }))[0];
  const onShakeRef = useRef(onShake);
  useEffect(() => {
    onShakeRef.current = onShake;
  }, [onShake]);

  useEffect(() => {
    if (!active || Platform.OS === "web") return;
    let last = 0;
    let sx = 0;
    let sy = 0;
    let sub: { remove: () => void } | undefined;
    let cancelled = false;

    Accelerometer.isAvailableAsync()
      .then((ok) => {
        if (!ok || cancelled) return;
        Accelerometer.setUpdateInterval(50);
        sub = Accelerometer.addListener(({ x = 0, y = 0, z = 0 }) => {
          const now = Date.now();
          if (magnitude(x, y, z) > threshold && now - last > COOLDOWN_MS) {
            last = now;
            onShakeRef.current();
          }
          if (tiltEnabled) {
            sx += (Math.max(-1, Math.min(1, x)) - sx) * 0.12;
            sy += (Math.max(-1, Math.min(1, y)) - sy) * 0.12;
            tilt.setValue({ x: sx, y: sy });
          }
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [active, threshold, tiltEnabled, tilt]);

  return tilt;
}
