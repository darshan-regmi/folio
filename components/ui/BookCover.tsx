import { Image } from 'expo-image';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText } from './AppText';

export interface BookCoverProps {
  uri?: string | null;
  title: string;
  author?: string | null;
  width: number;
  radius?: number;
  /** Dims the cover, e.g. for a finished or unavailable title. */
  muted?: boolean;
  style?: ViewStyle;
}

/**
 * Portrait book cover. Artwork is never stretched or cropped: covers keep their
 * own aspect ratio inside a 2:3 frame, and a typographic fallback stands in when
 * no cover exists so the shelf grid never collapses.
 */
export function BookCover({ uri, title, author, width, radius, muted = false, style }: BookCoverProps) {
  const { theme } = useTheme();
  const height = Math.round(width / theme.layout.coverAspectRatio);
  const corner = radius ?? theme.radii.sm;

  return (
    <View
      style={[
        styles.frame,
        {
          width,
          height,
          borderRadius: corner,
          backgroundColor: theme.colors.coverSurface,
          borderColor: theme.colors.line,
        },
        muted ? { opacity: 0.6 } : null,
        style,
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          transition={160}
          accessibilityLabel={`Cover of ${title}`}
        />
      ) : (
        <View style={[styles.fallback, { padding: Math.max(8, width * 0.09) }]}>
          <View style={[styles.rule, { backgroundColor: theme.colors.line }]} />
          <AppText
            variant={width >= 140 ? 'bodySmall' : 'caption'}
            display
            numberOfLines={5}
            style={styles.fallbackTitle}
          >
            {title}
          </AppText>
          {author ? (
            <AppText variant="overline" tone="subtle" numberOfLines={2} style={styles.fallbackAuthor}>
              {author}
            </AppText>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  fallback: {
    flex: 1,
    justifyContent: 'center',
    gap: 8,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    width: '38%',
  },
  fallbackTitle: {
    // Books have no cover: the title does the work, set like a spine label.
  },
  fallbackAuthor: {
    textTransform: 'uppercase',
  },
});
