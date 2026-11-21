import { z } from 'zod';

import {
  APPEARANCE,
  AUTHOR_ROLES,
  BOOK_PROVIDERS,
  EDITION_FORMATS,
  LIBRARY_SORT_MODES,
  MAX_PAGE_SIZE,
  OWNERSHIP_STATUS,
  READING_STATUS,
  SHELF_SORT_MODES,
  THEME_IDS,
  VISIBILITY,
} from './enums';

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

export const visibilitySchema = z.enum(VISIBILITY);
export const ownershipStatusSchema = z.enum(OWNERSHIP_STATUS);
export const readingStatusSchema = z.enum(READING_STATUS);
export const editionFormatSchema = z.enum(EDITION_FORMATS);
export const shelfSortModeSchema = z.enum(SHELF_SORT_MODES);
export const authorRoleSchema = z.enum(AUTHOR_ROLES);
export const themeIdSchema = z.enum(THEME_IDS);
export const appearanceSchema = z.enum(APPEARANCE);
export const bookProviderSchema = z.enum(BOOK_PROVIDERS);
export const librarySortModeSchema = z.enum(LIBRARY_SORT_MODES);

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,30}$/, 'Use 3-30 lowercase letters, numbers, or underscores.');

export const isoDateSchema = z.iso.date();

const nullableText = (max: number) => z.string().trim().max(max).nullable();

/* ------------------------------------------------------------------ */
/* Profiles                                                            */
/* ------------------------------------------------------------------ */

export const profileUpdateSchema = z.strictObject({
  username: usernameSchema.optional(),
  displayName: nullableText(80).optional(),
  bio: nullableText(500).optional(),
  visibility: visibilitySchema.optional(),
  defaultShelfVisibility: visibilitySchema.optional(),
  themeId: themeIdSchema.optional(),
  appearance: appearanceSchema.optional(),
});

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

/* ------------------------------------------------------------------ */
/* Shelves                                                             */
/* ------------------------------------------------------------------ */

const shelfNameSchema = z.string().trim().min(1, 'Give your shelf a name.').max(60);
const shelfDescriptionSchema = nullableText(280);

export const shelfCreateSchema = z.strictObject({
  name: shelfNameSchema,
  description: shelfDescriptionSchema.optional(),
  visibility: visibilitySchema.optional(),
  sortMode: shelfSortModeSchema.optional(),
});

export const shelfUpdateSchema = z.strictObject({
  name: shelfNameSchema.optional(),
  description: shelfDescriptionSchema.optional(),
  visibility: visibilitySchema.optional(),
  sortMode: shelfSortModeSchema.optional(),
  position: z.number().int().min(0).max(10_000).optional(),
});

export const shelfEntryCreateSchema = z.strictObject({
  libraryEntryId: z.uuid(),
});

export const shelfReorderSchema = z.strictObject({
  orderedEntryIds: z.array(z.uuid()).max(500),
});

export type ShelfCreate = z.infer<typeof shelfCreateSchema>;
export type ShelfUpdate = z.infer<typeof shelfUpdateSchema>;

/* ------------------------------------------------------------------ */
/* Library                                                             */
/* ------------------------------------------------------------------ */

export const libraryEntryUpdateSchema = z.strictObject({
  ownershipStatus: ownershipStatusSchema.optional(),
  readingStatus: readingStatusSchema.optional(),
  editionId: z.uuid().nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  notes: nullableText(5000).optional(),
  isFavorite: z.boolean().optional(),
  startedOn: isoDateSchema.nullable().optional(),
  finishedOn: isoDateSchema.nullable().optional(),
});

export const progressUpdateSchema = z
  .strictObject({
    page: z.number().int().min(0).max(100_000).optional(),
    percent: z.number().min(0).max(100).optional(),
  })
  .refine((value) => value.page !== undefined || value.percent !== undefined, {
    message: 'Provide a page or a percent.',
  });

export const libraryQuerySchema = z.strictObject({
  status: readingStatusSchema.optional(),
  ownership: ownershipStatusSchema.optional(),
  shelfId: z.uuid().optional(),
  sort: librarySortModeSchema.optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).optional(),
});

export type LibraryEntryUpdate = z.infer<typeof libraryEntryUpdateSchema>;
export type ProgressUpdate = z.infer<typeof progressUpdateSchema>;

/* ------------------------------------------------------------------ */
/* Import (catalog writes)                                             */
/* ------------------------------------------------------------------ */

export const importBookSchema = z.strictObject({
  provider: bookProviderSchema,
  externalId: z.string().min(1).nullable(),
  work: z.strictObject({
    title: z.string().trim().min(1).max(300),
    subtitle: nullableText(300).optional(),
    description: nullableText(5000).optional(),
    firstPublishedYear: z.number().int().min(1).max(3000).nullable().optional(),
    authors: z.array(z.string().trim().min(1).max(200)).max(10),
    subjects: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
    coverUrl: z.url().max(2000).nullable().optional(),
  }),
  edition: z.strictObject({
    title: nullableText(300).optional(),
    publisher: nullableText(200).optional(),
    publishedYear: z.number().int().min(1).max(3000).nullable().optional(),
    format: editionFormatSchema.optional(),
    pageCount: z.number().int().min(1).max(100_000).nullable().optional(),
    language: nullableText(35).optional(),
    isbn10: z.string().min(10).max(10).nullable().optional(),
    isbn13: z.string().min(13).max(13).nullable().optional(),
    coverUrl: z.url().max(2000).nullable().optional(),
  }),
  entry: z.strictObject({
    ownershipStatus: ownershipStatusSchema.optional(),
    readingStatus: readingStatusSchema.optional(),
    shelfIds: z.array(z.uuid()).max(50).optional(),
  }),
});

export type ImportBookInput = z.infer<typeof importBookSchema>;

/* ------------------------------------------------------------------ */
/* Response DTOs (types only — the client trusts the server)            */
/* ------------------------------------------------------------------ */

export interface AuthorRefDto {
  id: string;
  name: string;
}

export interface WorkSummaryDto {
  id: string;
  title: string;
  subtitle: string | null;
  authors: AuthorRefDto[];
  firstPublishedYear: number | null;
  coverUrl: string | null;
}

export interface EditionDto {
  id: string;
  workId: string;
  title: string | null;
  publisher: string | null;
  publishedYear: number | null;
  format: (typeof EDITION_FORMATS)[number];
  pageCount: number | null;
  language: string | null;
  isbn10: string | null;
  isbn13: string | null;
  coverUrl: string | null;
}

export interface LibraryEntryDto {
  id: string;
  work: WorkSummaryDto;
  edition: EditionDto | null;
  ownershipStatus: (typeof OWNERSHIP_STATUS)[number];
  readingStatus: (typeof READING_STATUS)[number];
  progressPages: number | null;
  progressPercent: number | null;
  rating: number | null;
  isFavorite: boolean;
  notes: string | null;
  startedOn: string | null;
  finishedOn: string | null;
  addedAt: string;
  updatedAt: string;
  shelfIds: string[];
}

export interface ShelfSummaryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  visibility: (typeof VISIBILITY)[number];
  sortMode: (typeof SHELF_SORT_MODES)[number];
  position: number;
  entryCount: number;
  coverUrls: string[];
  createdAt: string;
  updatedAt: string;
}

/** Owner-only view of a shelf: the capability link for unlisted shelves. */
export interface ShelfDetailDto extends ShelfSummaryDto {
  shareToken: string;
}

export interface ProfileDto {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  visibility: (typeof VISIBILITY)[number];
  defaultShelfVisibility: (typeof VISIBILITY)[number];
  themeId: (typeof THEME_IDS)[number];
  appearance: (typeof APPEARANCE)[number];
  createdAt: string;
  updatedAt: string;
}

export interface PublicShelfSummaryDto {
  name: string;
  slug: string;
  description: string | null;
  entryCount: number;
  coverUrls: string[];
}

export interface PublicProfileDto {
  username: string;
  displayName: string | null;
  bio: string | null;
  bookCount: number;
  shelves: PublicShelfSummaryDto[];
}

export interface PublicShelfEntryDto {
  workId: string;
  title: string;
  authorName: string | null;
  coverUrl: string | null;
  position: number;
}

export interface PublicShelfDto {
  username: string;
  displayName: string | null;
  name: string;
  description: string | null;
  visibility: (typeof VISIBILITY)[number];
  entries: PublicShelfEntryDto[];
}

export interface PageDto<T> {
  items: T[];
  nextCursor: string | null;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
