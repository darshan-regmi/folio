import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

export const visibilityEnum = pgEnum('visibility', ['private', 'unlisted', 'public']);

export const ownershipStatusEnum = pgEnum('ownership_status', [
  'none',
  'owned',
  'borrowed',
  'wanted',
]);

export const readingStatusEnum = pgEnum('reading_status', [
  'unread',
  'want_to_read',
  'reading',
  'paused',
  'finished',
  'did_not_finish',
]);

export const editionFormatEnum = pgEnum('edition_format', [
  'hardcover',
  'paperback',
  'ebook',
  'audiobook',
  'other',
]);

export const shelfSortModeEnum = pgEnum('shelf_sort_mode', [
  'manual',
  'title',
  'author',
  'added',
  'rating',
]);

export const authorRoleEnum = pgEnum('author_role', [
  'author',
  'editor',
  'translator',
  'illustrator',
]);

/* ------------------------------------------------------------------ */
/* Identity                                                            */
/* ------------------------------------------------------------------ */

/**
 * A reader profile. `id` is internal; `authUid` is the Firebase UID.
 * Decoupling the two keeps public URLs and foreign keys independent of
 * the identity provider.
 */
export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    authUid: text('auth_uid').notNull(),
    authProvider: text('auth_provider').notNull().default('password'),
    username: text('username').notNull(),
    displayName: text('display_name'),
    bio: text('bio'),
    avatarPath: text('avatar_path'),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    defaultShelfVisibility: visibilityEnum('default_shelf_visibility')
      .notNull()
      .default('private'),
    themeId: text('theme_id').notNull().default('paper'),
    appearance: text('appearance').notNull().default('system'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('profiles_auth_uid_key').on(table.authUid),
    unique('profiles_username_key').on(table.username),
    check('profiles_username_format', sql`${table.username} ~ '^[a-z0-9_]{3,30}$'`),
    check(
      'profiles_theme_id_format',
      sql`${table.themeId} in ('paper', 'midnight', 'editorial', 'botanical')`,
    ),
    check('profiles_appearance_format', sql`${table.appearance} in ('system', 'light', 'dark')`),
    index('profiles_username_idx').on(table.username),
  ],
);

/* ------------------------------------------------------------------ */
/* Catalog: authors, works, editions                                   */
/* ------------------------------------------------------------------ */

export const authors = pgTable(
  'authors',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    sortName: text('sort_name'),
    normalizedName: text('normalized_name').notNull(),
    bio: text('bio'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('authors_normalized_name_idx').on(table.normalizedName),
    index('authors_name_idx').on(table.name),
  ],
);

/**
 * A book as a work: the abstract title, independent of any publication.
 * ISBNs never live here — they belong to editions.
 */
export const works = pgTable(
  'works',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    subtitle: text('subtitle'),
    originalTitle: text('original_title'),
    originalLanguage: text('original_language'),
    firstPublishedYear: integer('first_published_year'),
    description: text('description'),
    coverUrl: text('cover_url'),
    primaryAuthorId: uuid('primary_author_id').references(() => authors.id, {
      onDelete: 'set null',
    }),
    normalizedTitle: text('normalized_title').generatedAlwaysAs(
      sql`lower(regexp_replace(title, '[^a-zA-Z0-9]+', '', 'g'))`,
    ),
    mergedIntoWorkId: uuid('merged_into_work_id').references((): AnyPgColumn => works.id, {
      onDelete: 'set null',
    }),
    createdBy: uuid('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('works_normalized_title_idx').on(table.normalizedTitle),
    index('works_primary_author_idx').on(table.primaryAuthorId),
    check(
      'works_first_published_year_range',
      sql`${table.firstPublishedYear} is null or (${table.firstPublishedYear} between 1 and 3000)`,
    ),
  ],
);

export const workAuthors = pgTable(
  'work_authors',
  {
    workId: uuid('work_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => authors.id, { onDelete: 'cascade' }),
    role: authorRoleEnum('role').notNull().default('author'),
    position: integer('position').notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.workId, table.authorId, table.role] }),
    index('work_authors_author_idx').on(table.authorId),
  ],
);

/**
 * A specific publication of a work. ISBN belongs here.
 */
export const editions = pgTable(
  'editions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workId: uuid('work_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    title: text('title'),
    publisher: text('publisher'),
    publishedYear: integer('published_year'),
    format: editionFormatEnum('format').notNull().default('paperback'),
    pageCount: integer('page_count'),
    language: text('language'),
    isbn10: text('isbn10'),
    isbn13: text('isbn13'),
    coverUrl: text('cover_url'),
    createdBy: uuid('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('editions_work_idx').on(table.workId),
    unique('editions_id_work_id_key').on(table.id, table.workId),
    uniqueIndex('editions_isbn13_key')
      .on(table.isbn13)
      .where(sql`${table.isbn13} is not null`),
    uniqueIndex('editions_isbn10_key')
      .on(table.isbn10)
      .where(sql`${table.isbn10} is not null`),
    check(
      'editions_isbn10_format',
      sql`${table.isbn10} is null or ${table.isbn10} ~ '^[0-9]{9}[0-9X]$'`,
    ),
    check(
      'editions_isbn13_format',
      sql`${table.isbn13} is null or ${table.isbn13} ~ '^[0-9]{13}$'`,
    ),
    check(
      'editions_page_count_positive',
      sql`${table.pageCount} is null or ${table.pageCount} > 0`,
    ),
    check(
      'editions_published_year_range',
      sql`${table.publishedYear} is null or (${table.publishedYear} between 1 and 3000)`,
    ),
  ],
);

/**
 * Provider identity per entity, so new metadata sources need no migration.
 */
export const workExternalIds = pgTable(
  'work_external_ids',
  {
    workId: uuid('work_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    externalId: text('external_id').notNull(),
    importedAt: timestamp('imported_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.externalId] }),
    index('work_external_ids_work_idx').on(table.workId),
  ],
);

export const editionExternalIds = pgTable(
  'edition_external_ids',
  {
    editionId: uuid('edition_id')
      .notNull()
      .references(() => editions.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    externalId: text('external_id').notNull(),
    importedAt: timestamp('imported_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.externalId] }),
    index('edition_external_ids_edition_idx').on(table.editionId),
  ],
);

export const subjects = pgTable(
  'subjects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
  },
  (table) => [unique('subjects_slug_key').on(table.slug)],
);

export const workSubjects = pgTable(
  'work_subjects',
  {
    workId: uuid('work_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    subjectId: uuid('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.workId, table.subjectId] })],
);

/* ------------------------------------------------------------------ */
/* Library                                                             */
/* ------------------------------------------------------------------ */

/**
 * One reader's relationship to a work. Reading status and ownership are
 * independent columns by design.
 */
export const libraryEntries = pgTable(
  'library_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    workId: uuid('work_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    editionId: uuid('edition_id'),
    ownershipStatus: ownershipStatusEnum('ownership_status').notNull().default('none'),
    readingStatus: readingStatusEnum('reading_status').notNull().default('unread'),
    progressPages: integer('progress_pages'),
    progressPercent: integer('progress_percent'),
    rating: integer('rating'),
    isFavorite: boolean('is_favorite').notNull().default(false),
    notes: text('notes'),
    startedOn: date('started_on', { mode: 'string' }),
    finishedOn: date('finished_on', { mode: 'string' }),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('library_entries_user_work_key').on(table.userId, table.workId),
    unique('library_entries_id_user_id_key').on(table.id, table.userId),
    // No ON DELETE SET NULL: it would attempt to null the NOT NULL work_id.
    foreignKey({
      name: 'library_entries_edition_work_fk',
      columns: [table.editionId, table.workId],
      foreignColumns: [editions.id, editions.workId],
    }),
    index('library_entries_user_added_idx').on(table.userId, table.addedAt),
    index('library_entries_work_idx').on(table.workId),
    index('library_entries_wishlist_idx')
      .on(table.userId)
      .where(sql`${table.ownershipStatus} = 'wanted'`),
    check(
      'library_entries_progress_percent_range',
      sql`${table.progressPercent} is null or (${table.progressPercent} between 0 and 100)`,
    ),
    check(
      'library_entries_progress_pages_positive',
      sql`${table.progressPages} is null or ${table.progressPages} >= 0`,
    ),
    check('library_entries_rating_range', sql`${table.rating} is null or (${table.rating} between 1 and 5)`),
  ],
);

export const shelves = pgTable(
  'shelves',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    visibility: visibilityEnum('visibility').notNull().default('private'),
    sortMode: shelfSortModeEnum('sort_mode').notNull().default('manual'),
    position: integer('position').notNull().default(0),
    shareToken: uuid('share_token').notNull().defaultRandom(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('shelves_user_slug_key').on(table.userId, table.slug),
    unique('shelves_id_user_id_key').on(table.id, table.userId),
    index('shelves_user_position_idx').on(table.userId, table.position),
    check('shelves_slug_format', sql`${table.slug} ~ '^[a-z0-9-]{1,60}$'`),
    check('shelves_name_length', sql`char_length(${table.name}) between 1 and 60`),
  ],
);

/**
 * A library entry can sit on many shelves. `user_id` is denormalized so
 * composite foreign keys make cross-user assignment impossible.
 */
export const shelfEntries = pgTable(
  'shelf_entries',
  {
    shelfId: uuid('shelf_id').notNull(),
    libraryEntryId: uuid('library_entry_id').notNull(),
    userId: uuid('user_id').notNull(),
    position: integer('position').notNull().default(0),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.shelfId, table.libraryEntryId] }),
    foreignKey({
      name: 'shelf_entries_shelf_fk',
      columns: [table.shelfId, table.userId],
      foreignColumns: [shelves.id, shelves.userId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'shelf_entries_entry_fk',
      columns: [table.libraryEntryId, table.userId],
      foreignColumns: [libraryEntries.id, libraryEntries.userId],
    }).onDelete('cascade'),
    index('shelf_entries_entry_idx').on(table.libraryEntryId),
    index('shelf_entries_user_idx').on(table.userId),
  ],
);

/* ------------------------------------------------------------------ */
/* Metadata cache                                                      */
/* ------------------------------------------------------------------ */

export const metadataCache = pgTable(
  'metadata_cache',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    provider: text('provider').notNull(),
    queryHash: text('query_hash').notNull(),
    payload: jsonb('payload').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [unique('metadata_cache_provider_query_key').on(table.provider, table.queryHash)],
);

/* ------------------------------------------------------------------ */
/* Inferred row types                                                  */
/* ------------------------------------------------------------------ */

export type ProfileRow = typeof profiles.$inferSelect;
export type AuthorRow = typeof authors.$inferSelect;
export type WorkRow = typeof works.$inferSelect;
export type EditionRow = typeof editions.$inferSelect;
export type LibraryEntryRow = typeof libraryEntries.$inferSelect;
export type ShelfRow = typeof shelves.$inferSelect;
export type ShelfEntryRow = typeof shelfEntries.$inferSelect;
