import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText } from './AppText';
import type { SegmentedOption } from './SegmentedControl';

/** Filters a list. For setting a value on something, use SegmentedControl. */
export function FilterTabs<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { theme } = useTheme();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View accessibilityRole="tablist" accessibilityLabel={label} style={styles.row}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={[styles.tab, { borderBottomColor: selected ? theme.colors.accent : 'transparent' }]}
            >
              <AppText variant="bodySmall" tone={selected ? 'default' : 'muted'}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 24 },
  tab: { minHeight: 44, justifyContent: 'center', borderBottomWidth: 2 },
});
