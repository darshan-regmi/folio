import { Tabs, useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText } from '@/components/ui';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, SymbolViewProps['name']> = {
  index: { ios: 'house', android: 'home', web: 'home' },
  library: { ios: 'books.vertical', android: 'library_books', web: 'library_books' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  wishlist: { ios: 'heart', android: 'favorite', web: 'favorite' },
};

/** A floating pill with Add raised in the middle. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const { theme } = useTheme();
  const { colors } = theme;
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Shelves has no button (it opens from Library), so the bar follows ICONS, not every route.
  const tabs = Object.keys(ICONS).map((name) => {
    const index = state.routes.findIndex((candidate) => candidate.name === name);
    const route = state.routes[index]!;
    const focused = state.index === index;
    const color = colors.canvas;
    const label = descriptors[route.key]?.options.title ?? route.name;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        style={[styles.tab, { opacity: focused ? 1 : 0.55 }]}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }}
      >
        <SymbolView name={ICONS[route.name]!} tintColor={color} size={24} />
        <AppText variant="overline" style={{ color }}>
          {label}
        </AppText>
      </Pressable>
    );
  });

  return (
    <View style={{ backgroundColor: colors.canvas, paddingBottom: insets.bottom + 8, paddingHorizontal: 16 }}>
      <View style={[styles.bar, { backgroundColor: colors.ink, borderColor: colors.line }]}>
        {tabs.slice(0, 2)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a book"
          onPress={() => router.push('/add')}
          style={({ pressed }) => [styles.add, { backgroundColor: colors.canvas, opacity: pressed ? 0.85 : 1 }]}
        >
          <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor={colors.ink} size={28} />
        </Pressable>
        {tabs.slice(2)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
  },
  tab: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', gap: 2 },
  add: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 },
});
