import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText } from './AppText';

export interface SectionProps {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  style?: ViewStyle;
}

/** Labelled group with an optional description, used to structure settings pages. */
export function Section({ title, description, action, children, style }: SectionProps) {
  const { theme } = useTheme();

  return (
    <View style={[styles.wrapper, { gap: theme.spacing.md }, style]}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="label" tone="muted" style={styles.overline}>
            {title.toUpperCase()}
          </AppText>
          {description ? (
            <AppText variant="bodySmall" tone="muted">
              {description}
            </AppText>
          ) : null}
        </View>
        {action}
      </View>
      <View style={{ gap: theme.spacing.md }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  overline: {
    letterSpacing: 1.1,
  },
});
