import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText } from './AppText';

/** A circular control. Give it a symbol, or a text glyph where no symbol fits. */
export function RoundButton({
  label,
  onPress,
  symbol,
  glyph,
  disabled,
}: {
  label: string;
  onPress: () => void;
  symbol?: SymbolViewProps['name'];
  glyph?: string;
  disabled?: boolean;
}) {
  const { theme } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.circle,
        { backgroundColor: theme.colors.surfaceRaised, opacity: pressed || disabled ? 0.7 : 1 },
      ]}
    >
      {symbol ? <SymbolView name={symbol} tintColor={theme.colors.ink} size={22} /> : null}
      {glyph ? <AppText variant="heading">{glyph}</AppText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
});
