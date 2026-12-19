import { render } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ThemeProvider } from "../theme/ThemeProvider";
import { Tabs } from "../navigation/AppNavigator";
import AchievementToast from "../components/AchievementToast";

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

/** Renders the whole tab app the way users see it. */
export async function renderApp() {
  return await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider>
        <NavigationContainer>
          <Tabs />
          <AchievementToast />
        </NavigationContainer>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}
