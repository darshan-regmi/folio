import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText, Screen } from '@/components/ui';

export interface AuthScaffoldProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Shown above the card when the reader arrived from a failed action. */
  banner?: ReactNode;
}

/**
 * Shared frame for every authentication screen: a quiet masthead, one focused
 * card, and a single footer action. Keeps sign-in, sign-up, and reset visually
 * identical in weight so the flow reads as one page.
 */
export function AuthScaffold({ title, subtitle, children, footer, banner }: AuthScaffoldProps) {
  const { theme } = useTheme();

  return (
    <Screen scroll contentContainerStyle={styles.page}>
      <View style={styles.masthead}>
        <AppText variant="hero" align="center">
          Folio
        </AppText>
        <View style={[styles.rule, { backgroundColor: theme.colors.accent }]} />
        <AppText variant="bodySmall" tone="muted" align="center">
          Your library, shelved beautifully.
        </AppText>
      </View>

      <View style={styles.cardColumn}>
        {banner}

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.line,
              borderRadius: theme.radii.lg,
              padding: theme.spacing.xl,
            },
          ]}
        >
          <AppText variant="title">{title}</AppText>
          <AppText variant="bodySmall" tone="muted" style={styles.subtitle}>
            {subtitle}
          </AppText>
          <View style={styles.form}>{children}</View>
        </View>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 40,
  },
  masthead: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 32,
  },
  rule: {
    height: 2,
    width: 28,
    borderRadius: 2,
  },
  cardColumn: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    gap: 20,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  subtitle: {
    marginBottom: 18,
  },
  form: {
    gap: 16,
  },
  footer: {
    alignItems: 'center',
  },
});
