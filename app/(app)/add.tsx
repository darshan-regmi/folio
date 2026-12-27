import {
  normalizeIsbn,
  type MetadataLookupDto,
  type OwnershipStatus,
  type ReadingStatus,
} from '@folio/shared';
import { SymbolView } from 'expo-symbols';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { FormBanner } from '@/components/auth/FormBanner';
import { useTheme } from '@/components/theme/ThemeProvider';
import {
  AppText,
  BookCover,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  TextField,
} from '@/components/ui';
import { useImportBook } from '@/features/library/api';
import { useIsbnLookup } from '@/features/metadata/api';

type ImportOwnership = Extract<OwnershipStatus, 'owned' | 'borrowed' | 'wanted'>;
type ImportReadingStatus = Extract<
  ReadingStatus,
  'unread' | 'want_to_read' | 'reading' | 'finished'
>;

const OWNERSHIP_OPTIONS: { value: ImportOwnership; label: string }[] = [
  { value: 'owned', label: 'Own it' },
  { value: 'borrowed', label: 'Borrowed' },
  { value: 'wanted', label: 'Wishlist' },
];

const READING_OPTIONS: { value: ImportReadingStatus; label: string }[] = [
  { value: 'unread', label: 'Unread' },
  { value: 'want_to_read', label: 'Want to read' },
  { value: 'reading', label: 'Reading' },
  { value: 'finished', label: 'Finished' },
];

const FORMAT_LABELS: Record<MetadataLookupDto['edition']['format'], string> = {
  hardcover: 'Hardcover',
  paperback: 'Paperback',
  ebook: 'Ebook',
  audiobook: 'Audiobook',
  other: 'Format not listed',
};

function authorLabel(work: MetadataLookupDto['work']): string | null {
  if (work.authors.length === 0) return null;
  if (work.authors.length <= 3) return work.authors.join(', ');
  return `${work.authors.slice(0, 3).join(', ')} & others`;
}

function editionSummary(edition: MetadataLookupDto['edition']): string | null {
  const parts = [
    edition.publisher,
    edition.publishedYear ? String(edition.publishedYear) : null,
    edition.pageCount ? `${edition.pageCount} pages` : null,
    FORMAT_LABELS[edition.format],
  ].filter((part): part is string => Boolean(part));

  return parts.length > 0 ? parts.join(' · ') : null;
}

interface PreviewProps {
  result: MetadataLookupDto;
  coverWidth: number;
  wide: boolean;
  ownership: ImportOwnership;
  readingStatus: ImportReadingStatus;
  onOwnership: (value: ImportOwnership) => void;
  onReadingStatus: (value: ImportReadingStatus) => void;
  onAdd: () => void;
  adding: boolean;
}

function LookupPreview({
  result,
  coverWidth,
  wide,
  ownership,
  readingStatus,
  onOwnership,
  onReadingStatus,
  onAdd,
  adding,
}: PreviewProps) {
  const { theme } = useTheme();
  const authors = authorLabel(result.work);
  const summary = editionSummary(result.edition);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.line,
          borderRadius: theme.radii.lg,
          padding: theme.spacing.lg,
        },
      ]}
    >
      <View
        style={[
          styles.hero,
          wide ? styles.heroWide : null,
          { gap: theme.spacing.lg },
        ]}
      >
        <BookCover
          uri={result.edition.coverUrl}
          title={result.work.title}
          author={authors}
          width={coverWidth}
        />

        <View style={styles.heroText}>
          <AppText variant="title">{result.work.title}</AppText>
          {result.work.subtitle ? (
            <AppText variant="body" tone="muted">
              {result.work.subtitle}
            </AppText>
          ) : null}
          {authors ? (
            <AppText variant="bodySmall" tone="muted">
              {authors}
            </AppText>
          ) : null}
          {summary ? (
            <AppText variant="caption" tone="subtle">
              {summary}
            </AppText>
          ) : null}
          <AppText variant="caption" tone="subtle">
            ISBN {result.isbn13}
          </AppText>
          {result.work.description ? (
            <AppText
              variant="bodySmall"
              tone="muted"
              numberOfLines={5}
              style={{ marginTop: theme.spacing.sm }}
            >
              {result.work.description}
            </AppText>
          ) : null}
        </View>
      </View>

      <View
        style={[
          styles.controls,
          { marginTop: theme.spacing.xl, gap: theme.spacing.lg },
        ]}
      >
        <View style={{ gap: 6 }}>
          <AppText variant="label" tone="muted">
            Ownership
          </AppText>
          <SegmentedControl
            label="Ownership"
            options={OWNERSHIP_OPTIONS}
            value={ownership}
            onChange={onOwnership}
            disabled={adding}
          />
          <AppText variant="caption" tone="subtle">
            Ownership is separate from reading status.
          </AppText>
        </View>

        <View style={{ gap: 6 }}>
          <AppText variant="label" tone="muted">
            Reading status
          </AppText>
          <SegmentedControl
            label="Reading status"
            options={READING_OPTIONS}
            value={readingStatus}
            onChange={onReadingStatus}
            disabled={adding}
          />
        </View>

        <Button
          label="Add to library"
          onPress={onAdd}
          loading={adding}
          fullWidth
          haptic
        />
      </View>
    </View>
  );
}

export default function AddBookScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const lookup = useIsbnLookup();
  const importBook = useImportBook();

  const [isbn, setIsbn] = useState('');
  const [result, setResult] = useState<MetadataLookupDto | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [ownership, setOwnership] = useState<ImportOwnership>('owned');
  const [readingStatus, setReadingStatus] = useState<ImportReadingStatus>('unread');

  const wide = width >= 720;
  const coverWidth = wide ? 180 : Math.min(160, width * 0.42);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function find() {
    setFormError(null);

    const normalized = normalizeIsbn(isbn);
    if (!normalized) {
      setResult(null);
      setFormError('Enter a valid ISBN-10 or ISBN-13.');
      return;
    }

    try {
      const found = await lookup.mutateAsync(normalized.isbn13);
      setResult(found);
      setOwnership('owned');
      setReadingStatus('unread');
    } catch (error) {
      setResult(null);
      setFormError(
        error instanceof Error ? error.message : 'Could not look up that ISBN.',
      );
    }
  }

  async function add() {
    if (!result) return;
    setFormError(null);

    try {
      const entry = await importBook.mutateAsync({
        provider: result.provider,
        externalId: result.externalId,
        workExternalId: result.workExternalId,
        work: result.work,
        edition: result.edition,
        entry: { ownershipStatus: ownership, readingStatus },
      });

      router.replace({ pathname: '/book/[id]', params: { id: entry.id } });
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Could not add that book.',
      );
    }
  }

  return (
    <Screen scroll bottomInset>
      <ScreenHeader
        title="Add a book"
        subtitle="Look up an edition by ISBN. Google Books supplies the metadata, with Open Library as a fallback."
        action={
          <Button label="Back" variant="ghost" size="sm" onPress={goBack} />
        }
      />

      <View style={{ gap: theme.spacing.md, marginBottom: theme.spacing.xl }}>
        <TextField
          label="ISBN"
          value={isbn}
          onChangeText={(value) => {
            setIsbn(value);
            setResult(null);
            setFormError(null);
          }}
          placeholder="9780140328721"
          keyboardType="numbers-and-punctuation"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={20}
          returnKeyType="search"
          onSubmitEditing={() => void find()}
          editable={!lookup.isPending && !importBook.isPending}
          helper="10 or 13 digits. Hyphens and spaces are fine."
        />

        <Button
          label="Find book"
          onPress={() => void find()}
          loading={lookup.isPending}
          disabled={!isbn.trim() || importBook.isPending}
        />
      </View>

      {formError ? (
        <View style={{ marginBottom: theme.spacing.lg }}>
          <FormBanner message={formError} />
        </View>
      ) : null}

      {lookup.isPending ? (
        <Skeleton height={240} radius={theme.radii.lg} />
      ) : result ? (
        <LookupPreview
          result={result}
          coverWidth={coverWidth}
          wide={wide}
          ownership={ownership}
          readingStatus={readingStatus}
          onOwnership={setOwnership}
          onReadingStatus={setReadingStatus}
          onAdd={() => void add()}
          adding={importBook.isPending}
        />
      ) : (
        <EmptyState
          title="Find a book by ISBN"
          message="The ISBN sits on the back cover, above the barcode. It identifies this exact edition, not just the title."
          icon={
            <SymbolView
              name={{
                ios: 'books.vertical',
                android: 'library_books',
                web: 'library_books',
              }}
              tintColor={theme.colors.inkSubtle}
              size={36}
            />
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  hero: {
    alignItems: 'flex-start',
  },
  heroWide: {
    flexDirection: 'row',
  },
  heroText: {
    flex: 1,
    gap: 4,
  },
  controls: {
    width: '100%',
  },
});
