import { useState } from "react";

/**
 * Returns a number that goes up each time `visible` turns on. Use it as a `key`
 * so a sheet's form starts fresh on every open, without resetting state in an effect.
 */
export function useOpenSession(visible: boolean) {
  const [session, setSession] = useState(visible ? 1 : 0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setSession((n) => n + 1);
  }
  return session;
}
