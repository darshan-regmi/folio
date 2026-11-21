import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText } from './AppText';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  style?: ViewStyle;
}

/** Page masthead. One per screen, set in the display face of the active theme. */
export function ScreenHeader({ title, subtitle, action, style }: ScreenHeaderProps) {
  const { theme } = useTheme();

  return (
    <View style={[styles.wrapper, { marginBottom: theme.spacing.xl }, style]}>
      <View style={styles.row}>
        <AppText variant="display" style={styles.title}>
          {title}
        </AppText>
        {action}
      </View>
      {subtitle ? (
        <AppText variant="body" tone="muted" style={styles.subtitle}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    flexShrink: 1,
  },
  subtitle: {
    marginTop: 6,
    maxWidth: 560,
  },
});
