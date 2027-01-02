import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText, ShelfBoard } from '@/components/ui';
import { sampleCovers } from '@/constants/theme/tokens';

// Invented books: real cover art is not ours to use.
const SAMPLES = [
  { title: 'The Orchard at Low Tide', author: 'M. Ferrand' },
  { title: 'Notes from a Small Lantern', author: 'I. Okafor' },
  { title: 'North of the Paper Sea', author: 'R. Lindqvist' },
  { title: 'A Year of Quiet Rooms', author: 'S. Tamang' },
] as const;

const WIDTH = 190;
const HEIGHT = 285;

function Card({ index, progress }: { index: number; progress: SharedValue<number> }) {
  const { theme } = useTheme();
  const { background, ink: color } = sampleCovers[index]!;

  const animated = useAnimatedStyle(() => {
    const count = SAMPLES.length;
    // 0 is the front card. Between count-1 and count it is on its way to the back.
    const depth = (((index - progress.value) % count) + count) % count;
    const leaving = depth > count - 1 ? count - depth : 0;
    const place = leaving ? leaving * (count - 1) : depth;
    const swing = Math.sin(Math.PI * leaving);
    return {
      zIndex: leaving && leaving < 0.5 ? count : count - Math.round(place),
      transform: [
        { translateX: swing * WIDTH },
        { translateY: -place * 16 },
        { rotate: `${swing * 14 + place * (index % 2 ? 2.5 : -2.5)}deg` },
        { scale: 1 - place * 0.06 },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.card,
        { backgroundColor: background, borderColor: theme.colors.line, borderRadius: theme.radii.md },
        animated,
      ]}
    >
      <AppText variant="title" style={{ color }}>
        {SAMPLES[index]!.title}
      </AppText>
      <AppText variant="caption" style={{ color }}>
        {SAMPLES[index]!.author}
      </AppText>
    </Animated.View>
  );
}

export function CoverDeck() {
  const progress = useSharedValue(0);
  const still = useReducedMotion();

  useEffect(() => {
    if (still) return;
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      progress.value = withTiming(step, { duration: 700 });
    }, 2200);
    return () => clearInterval(timer);
  }, [progress, still]);

  return (
    <View aria-hidden style={styles.wrapper}>
      <View style={styles.deck}>
        {SAMPLES.map((sample, index) => (
          <Card key={sample.title} index={index} progress={progress} />
        ))}
      </View>
      <View style={styles.board}>
        <ShelfBoard />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', paddingTop: 56 },
  deck: { width: WIDTH, height: HEIGHT },
  card: {
    position: 'absolute',
    width: WIDTH,
    height: HEIGHT,
    padding: 18,
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
  },
  board: { width: 280 },
});
