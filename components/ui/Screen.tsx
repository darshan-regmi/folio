import { ScrollView, StyleSheet, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';

import { useTheme } from '@/components/theme/ThemeProvider';

export interface ScreenProps extends ViewProps {
  /** Wraps content in a ScrollView. Use for any screen whose content can grow. */
  scroll?: boolean;
  /** Adds a tab-bar-safe bottom inset. */
  bottomInset?: boolean;
  /** Applies the standard gutter and max content width. Off for edge-to-edge rails. */
  padded?: boolean;
  children?: ReactNode;
  contentContainerStyle?: ViewProps['style'];
}

/**
 * Page shell: safe-area aware, themed canvas, and centred on wide screens so
 * desktop web does not stretch book grids across the whole window.
 */
export function Screen({
  scroll = false,
  bottomInset = false,
  padded = true,
  style,
  contentContainerStyle,
  children,
  ...rest
}: ScreenProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const padding = {
    paddingHorizontal: padded ? theme.layout.gridGutter : 0,
    paddingTop: insets.top + theme.spacing.md,
    paddingBottom: theme.spacing.xl + (bottomInset ? insets.bottom : 0),
    maxWidth: theme.layout.maxContentWidth,
  };

  const containerStyle = [
    // Grow only: a content container that can shrink never becomes scrollable.
    styles.grow,
    { backgroundColor: theme.colors.canvas },
    contentContainerStyle,
  ];

  if (scroll) {
    return (
      <ScrollView
        style={[styles.fill, { backgroundColor: theme.colors.canvas }, style]}
        contentContainerStyle={[padding, styles.centered, containerStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        {...rest}
      >
        {children}
      </ScrollView>
    );
  }

  return (
    <View
      style={[
        styles.fill,
        styles.centered,
        padding,
        { backgroundColor: theme.colors.canvas },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: {
    flexGrow: 1,
  },
  fill: {
    flexGrow: 1,
    flexShrink: 1,
  },
  centered: {
    width: '100%',
    alignSelf: 'center',
  },
});
