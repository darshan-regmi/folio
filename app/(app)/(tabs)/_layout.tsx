import { Tabs } from 'expo-router';

import { TabBar } from '@/components/nav/TabBar';
import { useTheme } from '@/components/theme/ThemeProvider';

export default function TabsLayout() {
  const { theme } = useTheme();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.colors.canvas } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="library" options={{ title: 'Library' }} />
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="wishlist" options={{ title: 'Saved' }} />
      <Tabs.Screen name="shelves" options={{ title: 'Shelves' }} />
    </Tabs>
  );
}
