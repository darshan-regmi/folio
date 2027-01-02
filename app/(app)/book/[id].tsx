import {
  type EditionFormat,
  type LibraryEntryDto,
  type OwnershipStatus,
  type ReadingStatus,
} from '@folio/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FormBanner } from '@/components/auth/FormBanner';
import { CoverBackdrop } from '@/components/library/CoverBackdrop';
import { ProgressCard, ProgressFooter } from '@/components/library/ProgressEditor';
import { useTheme } from '@/components/theme/ThemeProvider';
import {
  AppText,
  BookCover,
  Button,
  EmptyState,
  Fade,
  RoundButton,
  Screen,
  Section,
  SegmentedControl,
  Skeleton,
} from '@/components/ui';
import {
  useLibraryEntry,
  useRemoveLibraryEntry,
  useUpdateLibraryEntry,
} from '@/features/library/api';
import { useSetOnShelf, useShelves } from '@/features/shelves/api';

const OWNERSHIP_OPTIONS: { value: OwnershipStatus; label: string }[] = [
  { value: 'owned', label: 'Own it' },
  { value: 'borrowed', label: 'Borrowed' },
  { value: 'wanted', label: 'Wishlist' },
  { value: 'none', label: 'Not owned' },
];

const READING_OPTIONS: { value: ReadingStatus; label: string }[] = [
  { value: 'unread', label: 'Unread' },
  { value: 'want_to_read', label: 'Want to read' },
  { value: 'reading', label: 'Reading' },
  { value: 'paused', label: 'Paused' },
  { value: 'finished', label: 'Finished' },
  { value: 'did_not_finish', label: 'Did not finish' },
];

const FORMAT_LABELS: Record<EditionFormat, string> = {
  hardcover: 'Hardcover',
  paperback: 'Paperback',
  ebook: 'Ebook',
  audiobook: 'Audiobook',
  other: 'Other',
};

function authorLabel(entry: LibraryEntryDto): string | null {
  const names = entry.work.authors.map((author) => author.name);
  if (names.length === 0) return null;
  if (names.length <= 3) return names.join(', ');
  return `${names.slice(0, 3).join(', ')} & others`;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { theme } = useTheme();

  return (
    <View style={[styles.detailRow, { borderBottomColor: theme.colors.line }]}>
      <AppText variant="caption" tone="subtle" style={styles.detailLabel}>
        {label}
      </AppText>
      <AppText variant="bodySmall" style={styles.detailValue}>
        {value}
      </AppText>
    </View>
  );
}

function ShelfPicker({ entry }: { entry: LibraryEntryDto }) {
  const router = useRouter();
  const shelves = useShelves();
  const setOnShelf = useSetOnShelf();

  if (shelves.isPending) return <Skeleton height={40} />;
  if (shelves.isError) return <FormBanner message={shelves.error.message} />;

  if (shelves.data.length === 0) {
    return (
      <Button label="Create a shelf" variant="secondary" onPress={() => router.push('/shelves')} />
    );
  }

  return (
    <View style={{ gap: 8 }}>
      {setOnShelf.isError ? <FormBanner message={setOnShelf.error.message} /> : null}
      <View style={styles.confirmActions}>
        {shelves.data.map((shelf) => {
          const on = entry.shelfIds.includes(shelf.id);
          return (
            <Button
              key={shelf.id}
              label={on ? `✓ ${shelf.name}` : shelf.name}
              size="sm"
              variant={on ? 'primary' : 'secondary'}
              accessibilityHint={on ? 'Removes the book from this shelf' : 'Adds the book to this shelf'}
              disabled={setOnShelf.isPending}
              style={{ marginRight: 8 }}
              onPress={() => setOnShelf.mutate({ shelfId: shelf.id, entryId: entry.id, on: !on })}
            />
          );
        })}
      </View>
    </View>
  );
}

interface EntryDetailProps {
  entry: LibraryEntryDto;
}

function EntryDetail({ entry }: EntryDetailProps) {
  const { theme } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const update = useUpdateLibraryEntry();
  const remove = useRemoveLibraryEntry();

  const [error, setError] = useState<string | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [now] = useState(() => Date.now());

  const insets = useSafeAreaInsets();
  const wide = width >= 720;
  const coverWidth = wide ? 220 : Math.min(180, width * 0.46);
  const authors = authorLabel(entry);
  const edition = entry.edition;
  const coverUrl = edition?.coverUrl ?? entry.work.coverUrl;

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function updateEntry(patch: Parameters<typeof update.mutate>[0]['patch']) {
    setError(null);
    update.mutate(
      { id: entry.id, patch },
      {
        onError: (cause) =>
          setError(cause instanceof Error ? cause.message : 'Could not update this book.'),
      },
    );
  }

  function removeEntry() {
    setError(null);
    remove.mutate(entry.id, {
      onSuccess: () => router.replace('/'),
      onError: (cause) =>
        setError(cause instanceof Error ? cause.message : 'Could not remove this book.'),
    });
  }

  const editionDetails: { label: string; value: string }[] = [];
  if (edition?.publisher) editionDetails.push({ label: 'Publisher', value: edition.publisher });
  if (edition?.publishedYear) {
    editionDetails.push({ label: 'Published', value: String(edition.publishedYear) });
  }
  if (edition?.pageCount) {
    editionDetails.push({ label: 'Pages', value: String(edition.pageCount) });
  }
  if (edition?.format) {
    editionDetails.push({ label: 'Format', value: FORMAT_LABELS[edition.format] });
  }
  if (edition?.language) editionDetails.push({ label: 'Language', value: edition.language });
  if (edition?.isbn13) editionDetails.push({ label: 'ISBN-13', value: edition.isbn13 });
  if (edition?.isbn10) editionDetails.push({ label: 'ISBN-10', value: edition.isbn10 });
  if (entry.work.firstPublishedYear) {
    editionDetails.push({
      label: 'First published',
      value: String(entry.work.firstPublishedYear),
    });
  }

  const stats: { label: string; value: string }[] = [];
  if (edition?.pageCount) stats.push({ label: 'Pages', value: String(edition.pageCount) });
  if (edition?.publishedYear) stats.push({ label: 'Published', value: String(edition.publishedYear) });
  if (entry.startedOn && !entry.finishedOn) {
    const days = Math.max(1, Math.floor((now - Date.parse(entry.startedOn)) / 86_400_000) + 1);
    stats.push({ label: 'Reading for', value: days === 1 ? '1 day' : `${days} days` });
  }

  return (
    <>
      <View
        style={{
          marginHorizontal: -theme.layout.gridGutter,
          marginTop: -(insets.top + theme.spacing.md),
          paddingTop: insets.top + theme.spacing.md,
          paddingHorizontal: theme.layout.gridGutter,
          paddingBottom: theme.spacing.xl,
        }}
      >
        <CoverBackdrop uri={coverUrl} veil={0.2} />
        <Fade height={160} />
        <View style={styles.topBar}>
          <RoundButton label="Back" symbol={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }} onPress={goBack} />
          <RoundButton
            label={entry.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
            glyph={entry.isFavorite ? '♥' : '♡'}
            disabled={update.isPending}
            onPress={() => updateEntry({ isFavorite: !entry.isFavorite })}
          />
        </View>
        <View style={styles.standCover}>
          <BookCover uri={coverUrl} title={entry.work.title} author={authors} width={coverWidth} />
        </View>
      </View>

      <View style={{ gap: theme.spacing.md, marginBottom: theme.spacing['2xl'] }}>
          <View style={{ gap: 4 }}>
            <AppText variant="display">{entry.work.title}</AppText>
            {entry.work.subtitle ? (
              <AppText variant="body" tone="muted">
                {entry.work.subtitle}
              </AppText>
            ) : null}
            {authors ? (
              <AppText variant="body" tone="muted">
                {authors}
              </AppText>
            ) : null}
          </View>

          <ProgressCard entry={entry} />

          {stats.length > 0 ? (
            <View style={styles.stats}>
              {stats.map((stat) => (
                <View
                  key={stat.label}
                  style={[styles.stat, { backgroundColor: theme.colors.surfaceRaised, borderRadius: theme.radii.md }]}
                >
                  <AppText variant="heading">{stat.value}</AppText>
                  <AppText variant="caption" tone="muted">
                    {stat.label}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}

          {entry.work.description ? (
            <View style={{ gap: 6 }}>
              <AppText variant="heading">About the book</AppText>
              <AppText variant="body" tone="muted" numberOfLines={expanded ? undefined : 4}>
                {entry.work.description}
              </AppText>
              {entry.work.description.length > 180 ? (
                <Button
                  label={expanded ? 'Show less' : 'Show more'}
                  variant="ghost"
                  size="sm"
                  onPress={() => setExpanded(!expanded)}
                />
              ) : null}
            </View>
          ) : null}

          <View style={{ gap: theme.spacing.lg, marginTop: theme.spacing.md }}>
            <View style={{ gap: 6 }}>
              <AppText variant="label" tone="muted">
                Reading status
              </AppText>
              <SegmentedControl
                label="Reading status"
                options={READING_OPTIONS}
                value={entry.readingStatus}
                onChange={(readingStatus) => updateEntry({ readingStatus })}
                disabled={update.isPending || remove.isPending}
              />
            </View>

            <View style={{ gap: 6 }}>
              <AppText variant="label" tone="muted">
                Ownership
              </AppText>
              <SegmentedControl
                label="Ownership"
                options={OWNERSHIP_OPTIONS}
                value={entry.ownershipStatus}
                onChange={(ownershipStatus) => updateEntry({ ownershipStatus })}
                disabled={update.isPending || remove.isPending}
              />
              <AppText variant="caption" tone="subtle">
                Reading status is independent of whether you own this book.
              </AppText>
            </View>
          </View>
      </View>

      {error ? (
        <View style={{ marginBottom: theme.spacing.lg }}>
          <FormBanner message={error} />
        </View>
      ) : null}

      <View style={{ gap: theme.spacing['2xl'] }}>
        <Section title="Shelves" description="Tap a shelf to add or remove this book.">
          <ShelfPicker entry={entry} />
        </Section>

        <Section title="This edition" description="Publisher, format, and ISBN identify this exact printing.">
          {editionDetails.length > 0 ? (
            <View>
              {editionDetails.map((detail) => (
                <DetailRow key={detail.label} label={detail.label} value={detail.value} />
              ))}
            </View>
          ) : (
            <AppText variant="bodySmall" tone="muted">
              No edition details were recorded for this book.
            </AppText>
          )}
        </Section>

        <Section title="Reading log">
          <DetailRow
            label="Added"
            value={new Date(entry.addedAt).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          />
          {entry.startedOn ? <DetailRow label="Started" value={entry.startedOn} /> : null}
          {entry.finishedOn ? <DetailRow label="Finished" value={entry.finishedOn} /> : null}
          {entry.rating ? <DetailRow label="Rating" value={`${entry.rating} / 5`} /> : null}
        </Section>

        <Section title="Manage" description="Removing a book deletes your entry, not the shared catalog record.">
          {confirmingRemove ? (
            <View style={[styles.confirm, { gap: theme.spacing.sm }]}>
              <AppText variant="bodySmall" tone="muted">
                Remove “{entry.work.title}” from your library?
              </AppText>
              <View style={[styles.confirmActions, { gap: theme.spacing.sm }]}>
                <Button
                  label="Remove"
                  variant="danger"
                  onPress={removeEntry}
                  loading={remove.isPending}
                  haptic
                />
                <Button
                  label="Keep it"
                  variant="ghost"
                  onPress={() => setConfirmingRemove(false)}
                  disabled={remove.isPending}
                />
              </View>
            </View>
          ) : (
            <Button
              label="Remove from library"
              variant="secondary"
              onPress={() => setConfirmingRemove(true)}
              disabled={update.isPending}
            />
          )}
        </Section>
      </View>
    </>
  );
}

export default function BookDetailScreen() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const router = useRouter();
  const { theme } = useTheme();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const entry = useLibraryEntry(id);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  if (entry.isPending) {
    return (
      <Screen scroll bottomInset>
        <Skeleton height={32} width="55%" radius={theme.radii.sm} />
        <View style={{ height: theme.spacing.xl }} />
        <Skeleton height={260} radius={theme.radii.lg} />
      </Screen>
    );
  }

  if (entry.isError || !entry.data) {
    return (
      <Screen scroll bottomInset>
        <EmptyState
          title="That book could not load"
          message={
            entry.error instanceof Error
              ? entry.error.message
              : 'This book is no longer in your library.'
          }
          action={
            <View style={[styles.errorActions, { gap: theme.spacing.sm }]}>
              <Button
                label="Try again"
                variant="secondary"
                onPress={() => void entry.refetch()}
              />
              <Button label="Back to library" variant="ghost" onPress={goBack} />
            </View>
          }
        />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.canvas }}>
      <Screen scroll>
        <EntryDetail entry={entry.data} />
      </Screen>
      <ProgressFooter entry={entry.data} />
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  standCover: { alignItems: 'center' },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, padding: 12, gap: 2 },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  detailLabel: {
    flexShrink: 0,
  },
  detailValue: {
    flexShrink: 1,
    textAlign: 'right',
  },
  confirm: {
    width: '100%',
  },
  confirmActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  errorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
});
