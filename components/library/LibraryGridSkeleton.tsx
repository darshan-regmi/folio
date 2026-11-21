import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { Skeleton } from '@/components/ui';

const GAP = 20;
const COLUMNS = 3;
const COVER_WIDTH = 128;

/** Placeholder shelf shown while the first library page loads. */
export function LibraryGridSkeleton() {
  const { theme } = useTheme();
  const height = Math.round(COVER_WIDTH / theme.layout.coverAspectRatio);

  return (
    <View style={styles.grid} accessibilityLabel="Loading your library">
      {Array.from({ length: COLUMNS * 2 }).map((_, index) => (
        <View key={index} style={{ width: COVER_WIDTH }}>
          <Skeleton width={COVER_WIDTH} height={height} radius={theme.radii.sm} />
          <Skeleton width={COVER_WIDTH * 0.85} height={13} style={{ marginTop: 12 }} />
          <Skeleton width={COVER_WIDTH * 0.55} height={11} style={{ marginTop: 6 }} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
});
