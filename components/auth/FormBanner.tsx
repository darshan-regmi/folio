import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText } from '@/components/ui';

export interface FormBannerProps {
  message: string;
  tone?: 'error' | 'info' | 'success';
  title?: string;
}

/** Inline status message for form failures and confirmations. */
export function FormBanner({ message, tone = 'error', title }: FormBannerProps) {
  const { theme } = useTheme();

  const color = {
    error: theme.colors.danger,
    info: theme.colors.accent,
    success: theme.colors.accent,
  }[tone];

  const background = {
    error: theme.colors.surfaceRaised,
    info: theme.colors.accentSoft,
    success: theme.colors.accentSoft,
  }[tone];

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.wrapper,
        {
          backgroundColor: background,
          borderColor: color,
          borderRadius: theme.radii.md,
          padding: theme.spacing.md,
        },
      ]}
    >
      {title ? (
        <AppText variant="label" style={{ color }}>
          {title}
        </AppText>
      ) : null}
      <AppText variant="bodySmall" tone={tone === 'error' ? 'danger' : 'default'}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
});
