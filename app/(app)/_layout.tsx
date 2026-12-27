import { Redirect, Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/components/theme/ThemeProvider';
import { LoadingScreen } from '@/components/ui';
import { useProfile } from '@/features/profile/api';
import { useAuth } from '@/providers/AuthProvider';

/**
 * Hydrates this device from the account's saved theme once, so a reader who
 * signs in on a new phone sees their chosen design immediately.
 */
function ProfileThemeSync() {
  const { data: profile } = useProfile();
  const { applyRemotePreferences } = useTheme();

  useEffect(() => {
    if (!profile) return;
    applyRemotePreferences({ themeId: profile.themeId, appearance: profile.appearance });
  }, [profile, applyRemotePreferences]);

  return null;
}

export default function AppLayout() {
  const { status } = useAuth();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  if (status === 'loading') {
    return <LoadingScreen label="Opening your library" />;
  }

  if (status !== 'signedIn') {
    return <Redirect href="/sign-in" />;
  }

  return (
    <>
      <ProfileThemeSync />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: theme.colors.accent,
          tabBarInactiveTintColor: theme.colors.tabInactive,
          tabBarStyle: {
            backgroundColor: theme.colors.canvas,
            borderTopColor: theme.colors.line,
            // The default 49pt bar is too short for an icon plus a label once
            // the safe-area inset is separate; the design needs a little more.
            height: 58 + insets.bottom,
          },
          // Tab labels use the smallest token: anything larger overflows the
          // 49pt bar and gets clipped on web.
          tabBarLabelStyle: {
            fontFamily: theme.typography.overline.fontFamily,
            fontSize: theme.typography.overline.fontSize,
            lineHeight: theme.typography.overline.lineHeight,
            letterSpacing: 0.2,
          },
          sceneStyle: { backgroundColor: theme.colors.canvas },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Library',
            tabBarIcon: ({ color }) => (
              <SymbolView
                name={{ ios: 'books.vertical', android: 'library_books', web: 'library_books' }}
                tintColor={color}
                size={24}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="shelves"
          options={{
            title: 'Shelves',
            tabBarIcon: ({ color }) => (
              <SymbolView
                name={{ ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' }}
                tintColor={color}
                size={24}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="wishlist"
          options={{
            title: 'Wishlist',
            tabBarIcon: ({ color }) => (
              <SymbolView
                name={{ ios: 'heart', android: 'favorite', web: 'favorite' }}
                tintColor={color}
                size={24}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color }) => (
              <SymbolView
                name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
                tintColor={color}
                size={24}
              />
            ),
          }}
        />

        {/*
         * Reached from the library rather than the tab bar. They stay inside the
         * authenticated tab group so the auth guard and theme providers apply,
         * but `href: null` keeps them out of the visible tab list.
         */}
        <Tabs.Screen name="add" options={{ href: null, title: 'Add a book' }} />
        <Tabs.Screen name="book/[id]" options={{ href: null, title: 'Book' }} />
      </Tabs>
    </>
  );
}
