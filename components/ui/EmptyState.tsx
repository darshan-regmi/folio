import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText } from './AppText';

export interface EmptyStateProps {
  title: string;
  message: string;
  /** Optional symbol or illustration. */
  icon?: ReactNode;
  action?: ReactNode;
  style?: ViewStyle;
}

/** Designed empty state. Every data-backed screen uses this instead of blank space. */
export function EmptyState({ title, message, icon, action, style }: EmptyStateProps) {
  const { theme } = useTheme();

  return (
    <View style={[styles.wrapper, { paddingVertical: theme.spacing['3xl'] }, style]}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      <AppText variant="body" tone="muted" align="center" style={styles.message}>
        {message}
      </AppText>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 8,
  },
  icon: {
    marginBottom: 8,
  },
  message: {
    maxWidth: 380,
  },
  action: {
    marginTop: 16,
    alignItems: 'center',
  },
});
