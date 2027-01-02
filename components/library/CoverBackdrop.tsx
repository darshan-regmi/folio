import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';

/** A blurred copy of the cover, veiled enough that text on top stays readable. */
export function CoverBackdrop({ uri, veil = 0.65 }: { uri: string | null | undefined; veil?: number }) {
  const { theme } = useTheme();

  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.accentSoft }]}>
      {uri ? (
        <>
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={40} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.canvas, opacity: veil }]} />
        </>
      ) : null}
    </View>
  );
}
