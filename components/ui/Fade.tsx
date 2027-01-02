import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';

const STEPS = 40;

/** Fades whatever is underneath into the page, without a gradient package. */
export function Fade({ height }: { height: number }) {
  const { theme } = useTheme();

  return (
    <View aria-hidden pointerEvents="none" style={styles.wrapper}>
      {Array.from({ length: STEPS }, (_, step) => (
        <View
          key={step}
          style={{
            height: height / STEPS,
            backgroundColor: theme.colors.canvas,
            opacity: ((step + 1) / STEPS) ** 1.5,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ wrapper: { position: 'absolute', left: 0, right: 0, bottom: 0 } });
