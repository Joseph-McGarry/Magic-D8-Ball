import { DarkTheme, NavigationContainer, type Theme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import BallScreen from "../screens/BallScreen";
import PlansScreen from "../screens/PlansScreen";
import IdeasScreen from "../screens/IdeasScreen";
import SettingsScreen from "../screens/SettingsScreen";
import AchievementToast from "../components/AchievementToast";
import TabBar from "./TabBar";
import { useTheme } from "../theme/ThemeProvider";
import { palette } from "../theme/palette";

export type TabParamList = { Ball: undefined; Plans: undefined; Ideas: undefined; Settings: undefined };

const Tab = createBottomTabNavigator<TabParamList>();

export function Tabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: palette.void }, animation: "fade" }}
    >
      <Tab.Screen name="Ball" component={BallScreen} />
      <Tab.Screen name="Plans" component={PlansScreen} />
      <Tab.Screen name="Ideas" component={IdeasScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const theme = useTheme();
  const navTheme: Theme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      background: palette.void,
      card: palette.ink,
      primary: theme.glow,
      text: palette.text,
      border: palette.hairline,
    },
  };
  return (
    <NavigationContainer theme={navTheme}>
      <Tabs />
      <AchievementToast />
    </NavigationContainer>
  );
}
