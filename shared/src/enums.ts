export const VISIBILITY = ['private', 'unlisted', 'public'] as const;
export type Visibility = (typeof VISIBILITY)[number];

export const OWNERSHIP_STATUS = ['none', 'owned', 'borrowed', 'wanted'] as const;
export type OwnershipStatus = (typeof OWNERSHIP_STATUS)[number];

export const READING_STATUS = [
  'unread',
  'want_to_read',
  'reading',
  'paused',
  'finished',
  'did_not_finish',
] as const;
export type ReadingStatus = (typeof READING_STATUS)[number];

export const EDITION_FORMATS = [
  'hardcover',
  'paperback',
  'ebook',
  'audiobook',
  'other',
] as const;
export type EditionFormat = (typeof EDITION_FORMATS)[number];

export const SHELF_SORT_MODES = ['manual', 'title', 'author', 'added', 'rating'] as const;
export type ShelfSortMode = (typeof SHELF_SORT_MODES)[number];

export const AUTHOR_ROLES = ['author', 'editor', 'translator', 'illustrator'] as const;
export type AuthorRole = (typeof AUTHOR_ROLES)[number];

export const THEME_IDS = ['paper', 'midnight', 'editorial', 'botanical'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const APPEARANCE = ['system', 'light', 'dark'] as const;
export type Appearance = (typeof APPEARANCE)[number];

export const BOOK_PROVIDERS = ['open_library', 'google_books', 'manual'] as const;
export type BookProvider = (typeof BOOK_PROVIDERS)[number];

export const LIBRARY_SORT_MODES = ['recent', 'title', 'author', 'rating'] as const;
export type LibrarySortMode = (typeof LIBRARY_SORT_MODES)[number];

export const DEFAULT_PAGE_SIZE = 40;
export const MAX_PAGE_SIZE = 100;
