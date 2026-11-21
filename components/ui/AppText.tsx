import { Text, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import type { TypeVariant } from '@/constants/theme/tokens';

export type TextTone = 'default' | 'muted' | 'subtle' | 'accent' | 'danger' | 'onAccent';

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  tone?: TextTone;
  /** Renders the variant with the display family even when it is a body size. */
  display?: boolean;
  align?: TextStyle['textAlign'];
}

export function AppText({
  variant = 'body',
  tone = 'default',
  display = false,
  align,
  style,
  ...rest
}: AppTextProps) {
  const { theme } = useTheme();
  const type = theme.typography[variant];

  const color = {
    default: theme.colors.ink,
    muted: theme.colors.inkMuted,
    subtle: theme.colors.inkSubtle,
    accent: theme.colors.accent,
    danger: theme.colors.danger,
    onAccent: theme.colors.accentInk,
  }[tone];

  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: display ? theme.typography.display.fontFamily : type.fontFamily,
          fontSize: type.fontSize,
          lineHeight: type.lineHeight,
          letterSpacing: type.letterSpacing,
          color,
        },
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}
