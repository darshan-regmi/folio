import type { EditionDto, LibraryEntryDto, ProfileDto, ShelfSummaryDto } from '@folio/shared';

import type { EditionRow, ProfileRow, ShelfRow } from '../db/schema';

export function toProfileDto(row: ProfileRow): ProfileDto {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    bio: row.bio,
    visibility: row.visibility,
    defaultShelfVisibility: row.defaultShelfVisibility,
    themeId: row.themeId as ProfileDto['themeId'],
    appearance: row.appearance as ProfileDto['appearance'],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toEditionDto(row: EditionRow): EditionDto {
  return {
    id: row.id,
    workId: row.workId,
    title: row.title,
    publisher: row.publisher,
    publishedYear: row.publishedYear,
    format: row.format,
    pageCount: row.pageCount,
    language: row.language,
    isbn10: row.isbn10,
    isbn13: row.isbn13,
    coverUrl: row.coverUrl,
  };
}

export function toShelfDto(row: ShelfRow, entryCount = 0, coverUrls: string[] = []): ShelfSummaryDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    visibility: row.visibility,
    sortMode: row.sortMode,
    position: row.position,
    entryCount,
    coverUrls,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function toIsoDate(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value);
}

interface LibraryRow {
  id: string;
  work_id: string;
  work_title: string;
  work_subtitle: string | null;
  work_description: string | null;
  first_published_year: number | null;
  cover_url: string | null;
  ownership_status: string;
  reading_status: string;
  progress_pages: number | null;
  progress_percent: number | null;
  rating: number | null;
  is_favorite: boolean;
  notes: string | null;
  started_on: string | null;
  finished_on: string | null;
  added_at: string | Date;
  updated_at: string | Date;
  authors: unknown;
  shelf_ids: unknown;
  edition_id: string | null;
  edition_work_id: string | null;
  edition_title: string | null;
  edition_publisher: string | null;
  edition_published_year: number | null;
  edition_format: string | null;
  edition_page_count: number | null;
  edition_language: string | null;
  edition_isbn10: string | null;
  edition_isbn13: string | null;
  edition_cover_url: string | null;
}

export function toLibraryEntryDto(row: LibraryRow): LibraryEntryDto {
  const edition =
    row.edition_id && row.edition_work_id
      ? {
          id: row.edition_id,
          workId: row.edition_work_id,
          title: row.edition_title,
          publisher: row.edition_publisher,
          publishedYear: row.edition_published_year,
          format: (row.edition_format ?? 'other') as EditionDto['format'],
          pageCount: row.edition_page_count,
          language: row.edition_language,
          isbn10: row.edition_isbn10,
          isbn13: row.edition_isbn13,
          coverUrl: row.edition_cover_url,
        }
      : null;

  return {
    id: row.id,
    work: {
      id: row.work_id,
      title: row.work_title,
      subtitle: row.work_subtitle,
      description: row.work_description,
      authors: Array.isArray(row.authors)
        ? (row.authors as { id: string; name: string }[])
        : [],
      firstPublishedYear: row.first_published_year,
      coverUrl: row.cover_url,
    },
    edition,
    ownershipStatus: row.ownership_status as LibraryEntryDto['ownershipStatus'],
    readingStatus: row.reading_status as LibraryEntryDto['readingStatus'],
    progressPages: row.progress_pages,
    progressPercent: row.progress_percent,
    rating: row.rating,
    isFavorite: row.is_favorite,
    notes: row.notes,
    startedOn: toIsoDate(row.started_on),
    finishedOn: toIsoDate(row.finished_on),
    addedAt: new Date(row.added_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    shelfIds: asStringArray(row.shelf_ids),
  };
}

export type { LibraryRow };
