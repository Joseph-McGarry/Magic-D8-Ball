import React, { createContext, useContext, useMemo } from "react";
import { useAppStore } from "../state/store";
import { themeById, type ThemeTokens } from "./themes";

const ThemeContext = createContext<ThemeTokens>(themeById(undefined));

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const themeId = useAppStore((s) => s.settings.themeId);
  const theme = useMemo(() => themeById(themeId), [themeId]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeTokens {
  return useContext(ThemeContext);
}
