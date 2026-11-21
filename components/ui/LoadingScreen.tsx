import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';

/** Neutral loading surface used while sessions or first data resolve. */
export function LoadingScreen({ label }: { label?: string }) {
  const { theme } = useTheme();

  return (
    <View
      style={[styles.fill, { backgroundColor: theme.colors.canvas }]}
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Loading'}
    >
      <ActivityIndicator color={theme.colors.accent} size="small" />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
