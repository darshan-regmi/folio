import {
  normalizeIsbn,
  type ImportBookInput,
  type LibraryEntryDto,
  type NormalizedIsbn,
} from '@folio/shared';
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';

import { withUserTx, type Tx } from '../db/client';
import { PG_UNIQUE_VIOLATION, isPgError } from '../db/errors';
import {
  authors,
  editionExternalIds,
  editions,
  libraryEntries,
  shelfEntries,
  shelves,
  subjects,
  workAuthors,
  workExternalIds,
  workSubjects,
  works,
} from '../db/schema';
import type { EditionRow, WorkRow } from '../db/schema';
import { badRequest } from '../errors';
import { slugifySubjectName } from '../services/slug';
import { getLibraryEntry } from './library';

export interface ImportBookResult {
  entry: LibraryEntryDto;
  created: boolean;
}

type WorkInput = ImportBookInput['work'];
type EditionInput = ImportBookInput['edition'];

/**
 * Matches the expression behind `works.normalized_title` so title-based dedupe
 * uses the same key as the generated column.
 */
function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function resolveIsbn(edition: EditionInput): NormalizedIsbn | null {
  const from13 = edition.isbn13 ? normalizeIsbn(edition.isbn13) : null;
  const from10 = edition.isbn10 ? normalizeIsbn(edition.isbn10) : null;

  if (edition.isbn13 && !from13) throw badRequest('Enter a valid ISBN-13.');
  if (edition.isbn10 && !from10) throw badRequest('Enter a valid ISBN-10.');

  const chosen = from13 ?? from10;
  if (!chosen) return null;

  if (from13 && from10 && from13.isbn13 !== from10.isbn13) {
    throw badRequest('The ISBN-10 and ISBN-13 describe different editions.');
  }

  return chosen;
}

async function lock(tx: Tx, key: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);
}

async function loadWork(tx: Tx, workId: string): Promise<WorkRow | null> {
  const [row] = await tx.select().from(works).where(eq(works.id, workId)).limit(1);
  return row ?? null;
}

async function findEdition(tx: Tx, isbn: NormalizedIsbn): Promise<EditionRow | null> {
  const conditions = [eq(editions.isbn13, isbn.isbn13)];
  if (isbn.isbn10) conditions.push(eq(editions.isbn10, isbn.isbn10));

  const [row] = await tx
    .select()
    .from(editions)
    .where(or(...conditions))
    .limit(1);

  return row ?? null;
}

async function findWorkByExternalId(
  tx: Tx,
  provider: ImportBookInput['provider'],
  workExternalId: string,
): Promise<string | null> {
  const [row] = await tx
    .select({ workId: workExternalIds.workId })
    .from(workExternalIds)
    .where(
      and(
        eq(workExternalIds.provider, provider),
        eq(workExternalIds.externalId, workExternalId),
      ),
    )
    .limit(1);

  return row?.workId ?? null;
}

async function findWorkByTitleAndAuthor(
  tx: Tx,
  normalizedTitle: string,
  normalizedAuthor: string,
): Promise<string | null> {
  const [row] = await tx
    .select({ id: works.id })
    .from(works)
    .innerJoin(workAuthors, eq(workAuthors.workId, works.id))
    .innerJoin(authors, eq(authors.id, workAuthors.authorId))
    .where(
      and(
        eq(works.normalizedTitle, normalizedTitle),
        eq(workAuthors.role, 'author'),
        eq(authors.normalizedName, normalizedAuthor),
        isNull(works.mergedIntoWorkId),
      ),
    )
    .limit(1);

  return row?.id ?? null;
}

interface AuthorRef {
  id: string;
  name: string;
}

/**
 * Finds or creates authors, taking advisory locks in sorted order first so two
 * imports that share authors cannot deadlock on each other's lock order.
 */
async function resolveAuthors(tx: Tx, names: string[]): Promise<AuthorRef[]> {
  const candidates = names
    .map((value) => {
      const name = value.trim().slice(0, 200);
      return { name, key: normalizeKey(name) };
    })
    .filter((candidate) => candidate.name.length > 0 && candidate.key.length > 0);

  const keys = [...new Set(candidates.map((candidate) => candidate.key))].sort();
  for (const key of keys) {
    await lock(tx, `author:${key}`);
  }

  const resolved: AuthorRef[] = [];
  const seen = new Set<string>();

  for (const candidate of candidates) {
    if (seen.has(candidate.key)) continue;
    seen.add(candidate.key);

    const [existing] = await tx
      .select({ id: authors.id, name: authors.name })
      .from(authors)
      .where(eq(authors.normalizedName, candidate.key))
      .limit(1);

    if (existing) {
      resolved.push(existing);
      continue;
    }

    const [created] = await tx
      .insert(authors)
      .values({ name: candidate.name, normalizedName: candidate.key })
      .returning({ id: authors.id, name: authors.name });

    if (created) resolved.push(created);
  }

  return resolved;
}

async function linkAuthors(tx: Tx, workId: string, authorRefs: AuthorRef[]): Promise<void> {
  for (const [index, author] of authorRefs.entries()) {
    await tx
      .insert(workAuthors)
      .values({ workId, authorId: author.id, role: 'author', position: index })
      .onConflictDoNothing();
  }
}

async function linkSubjects(tx: Tx, workId: string, names: string[]): Promise<void> {
  for (const value of names) {
    const name = value.trim().slice(0, 100);
    if (!name) continue;

    const slug = slugifySubjectName(name);
    const [inserted] = await tx
      .insert(subjects)
      .values({ name, slug })
      .onConflictDoNothing()
      .returning({ id: subjects.id });

    let subjectId = inserted?.id;
    if (!subjectId) {
      const [existing] = await tx
        .select({ id: subjects.id })
        .from(subjects)
        .where(eq(subjects.slug, slug))
        .limit(1);
      subjectId = existing?.id;
    }

    if (!subjectId) continue;
    await tx.insert(workSubjects).values({ workId, subjectId }).onConflictDoNothing();
  }
}

async function createWork(
  tx: Tx,
  userId: string,
  input: WorkInput,
  primaryAuthorId: string | null,
): Promise<WorkRow> {
  const [row] = await tx
    .insert(works)
    .values({
      title: input.title,
      subtitle: input.subtitle ?? null,
      description: input.description ?? null,
      firstPublishedYear: input.firstPublishedYear ?? null,
      coverUrl: input.coverUrl ?? null,
      primaryAuthorId,
      createdBy: userId,
    })
    .returning();

  if (!row) throw new Error('work insert returned no row');
  return row;
}

async function fillWork(
  tx: Tx,
  existing: WorkRow,
  input: WorkInput,
  primaryAuthorId: string | null,
): Promise<void> {
  const patch: Partial<
    Pick<
      WorkRow,
      'subtitle' | 'description' | 'firstPublishedYear' | 'coverUrl' | 'primaryAuthorId' | 'updatedAt'
    >
  > = {};

  if (!existing.subtitle && input.subtitle) patch.subtitle = input.subtitle;
  if (!existing.description && input.description) patch.description = input.description;
  if (!existing.firstPublishedYear && input.firstPublishedYear) {
    patch.firstPublishedYear = input.firstPublishedYear;
  }
  if (!existing.coverUrl && input.coverUrl) patch.coverUrl = input.coverUrl;
  if (!existing.primaryAuthorId && primaryAuthorId) patch.primaryAuthorId = primaryAuthorId;

  if (Object.keys(patch).length === 0) return;
  patch.updatedAt = new Date();

  await tx.update(works).set(patch).where(eq(works.id, existing.id));
}

async function createEdition(
  tx: Tx,
  userId: string,
  workId: string,
  input: EditionInput,
  isbn: NormalizedIsbn | null,
): Promise<EditionRow> {
  const [row] = await tx
    .insert(editions)
    .values({
      workId,
      title: input.title ?? null,
      publisher: input.publisher ?? null,
      publishedYear: input.publishedYear ?? null,
      format: input.format ?? 'other',
      pageCount: input.pageCount ?? null,
      language: input.language ?? null,
      isbn10: isbn?.isbn10 ?? null,
      isbn13: isbn?.isbn13 ?? null,
      coverUrl: input.coverUrl ?? null,
      createdBy: userId,
    })
    .returning();

  if (!row) throw new Error('edition insert returned no row');
  return row;
}

async function fillEdition(
  tx: Tx,
  existing: EditionRow,
  input: EditionInput,
): Promise<void> {
  const patch: Partial<
    Pick<
      EditionRow,
      | 'title'
      | 'publisher'
      | 'publishedYear'
      | 'format'
      | 'pageCount'
      | 'language'
      | 'coverUrl'
      | 'updatedAt'
    >
  > = {};

  if (!existing.title && input.title) patch.title = input.title;
  if (!existing.publisher && input.publisher) patch.publisher = input.publisher;
  if (!existing.publishedYear && input.publishedYear) patch.publishedYear = input.publishedYear;
  if (!existing.pageCount && input.pageCount) patch.pageCount = input.pageCount;
  if (!existing.language && input.language) patch.language = input.language;
  if (!existing.coverUrl && input.coverUrl) patch.coverUrl = input.coverUrl;
  if (existing.format === 'other' && input.format && input.format !== 'other') {
    patch.format = input.format;
  }

  if (Object.keys(patch).length === 0) return;
  patch.updatedAt = new Date();

  await tx.update(editions).set(patch).where(eq(editions.id, existing.id));
}

async function attachToShelves(
  tx: Tx,
  userId: string,
  entryId: string,
  shelfIds: string[],
): Promise<void> {
  const unique = [...new Set(shelfIds)];
  if (unique.length === 0) return;

  const owned = await tx
    .select({ id: shelves.id })
    .from(shelves)
    .where(and(eq(shelves.userId, userId), inArray(shelves.id, unique)));

  if (owned.length !== unique.length) {
    throw badRequest('One of those shelves is not yours.');
  }

  for (const shelfId of unique) {
    const [next] = await tx
      .select({ next: sql<number>`coalesce(max(${shelfEntries.position}) + 1, 0)` })
      .from(shelfEntries)
      .where(eq(shelfEntries.shelfId, shelfId));

    await tx
      .insert(shelfEntries)
      .values({
        shelfId,
        libraryEntryId: entryId,
        userId,
        position: Number(next?.next ?? 0),
      })
      .onConflictDoNothing();
  }
}

async function importOnce(userId: string, input: ImportBookInput): Promise<ImportBookResult> {
  const isbn = resolveIsbn(input.edition);
  const normalizedTitle = normalizeKey(input.work.title);
  const normalizedAuthor = input.work.authors[0] ? normalizeKey(input.work.authors[0]) : '';
  const workLockKey = normalizedAuthor
    ? `work:${normalizedTitle}:${normalizedAuthor}`
    : `work:${normalizedTitle}`;

  const result = await withUserTx(userId, async (tx) => {
    let workId: string | null = null;
    let existingWork: WorkRow | null = null;
    let existingEdition: EditionRow | null = null;

    // ISBN is the strongest edition key: it resolves both the edition and,
    // through it, the work.
    if (isbn) {
      existingEdition = await findEdition(tx, isbn);
      if (existingEdition) {
        workId = existingEdition.workId;
        existingWork = await loadWork(tx, workId);
      }
    }

    if (!workId && input.workExternalId) {
      workId = await findWorkByExternalId(tx, input.provider, input.workExternalId);
      if (workId) existingWork = await loadWork(tx, workId);
    }

    if (!workId) {
      await lock(tx, workLockKey);

      // An empty key means the title had no Latin alphanumerics (the generated
      // column strips them), so a title match would merge unrelated books.
      if (normalizedTitle && normalizedAuthor) {
        workId = await findWorkByTitleAndAuthor(tx, normalizedTitle, normalizedAuthor);
        if (workId) existingWork = await loadWork(tx, workId);
      }
    }

    const authorRefs = await resolveAuthors(tx, input.work.authors);
    const primaryAuthorId = authorRefs[0]?.id ?? null;

    if (!workId) {
      const created = await createWork(tx, userId, input.work, primaryAuthorId);
      workId = created.id;
      existingWork = created;
    } else if (existingWork) {
      await fillWork(tx, existingWork, input.work, primaryAuthorId);
    }

    const resolvedWorkId = workId;
    if (!resolvedWorkId) throw new Error('work could not be resolved');

    await linkAuthors(tx, resolvedWorkId, authorRefs);
    await linkSubjects(tx, resolvedWorkId, input.work.subjects ?? []);

    let resolvedEditionId: string;
    if (existingEdition) {
      await fillEdition(tx, existingEdition, input.edition);
      resolvedEditionId = existingEdition.id;
    } else {
      const created = await createEdition(tx, userId, resolvedWorkId, input.edition, isbn);
      resolvedEditionId = created.id;
    }

    if (input.workExternalId) {
      await tx
        .insert(workExternalIds)
        .values({
          workId: resolvedWorkId,
          provider: input.provider,
          externalId: input.workExternalId,
        })
        .onConflictDoNothing();
    }

    if (input.externalId) {
      await tx
        .insert(editionExternalIds)
        .values({
          editionId: resolvedEditionId,
          provider: input.provider,
          externalId: input.externalId,
        })
        .onConflictDoNothing();
    }

    const [existingEntry] = await tx
      .select()
      .from(libraryEntries)
      .where(
        and(
          eq(libraryEntries.userId, userId),
          eq(libraryEntries.workId, resolvedWorkId),
        ),
      )
      .limit(1);

    let resolvedEntryId: string;
    let createdEntry = false;

    if (existingEntry) {
      resolvedEntryId = existingEntry.id;

      // A previous import may have been metadata-only. Attaching the edition
      // improves that entry without overwriting a deliberate choice.
      if (!existingEntry.editionId) {
        await tx
          .update(libraryEntries)
          .set({ editionId: resolvedEditionId, updatedAt: new Date() })
          .where(eq(libraryEntries.id, resolvedEntryId));
      }
    } else {
      const today = new Date().toISOString().slice(0, 10);
      const readingStatus = input.entry.readingStatus ?? 'unread';

      const [created] = await tx
        .insert(libraryEntries)
        .values({
          userId,
          workId: resolvedWorkId,
          editionId: resolvedEditionId,
          ownershipStatus: input.entry.ownershipStatus ?? 'none',
          readingStatus,
          startedOn:
            readingStatus === 'reading' || readingStatus === 'finished' ? today : null,
          finishedOn: readingStatus === 'finished' ? today : null,
        })
        .returning({ id: libraryEntries.id });

      if (!created) throw new Error('library entry insert returned no row');
      resolvedEntryId = created.id;
      createdEntry = true;
    }

    await attachToShelves(tx, userId, resolvedEntryId, input.entry.shelfIds ?? []);

    return { entryId: resolvedEntryId, created: createdEntry };
  });

  const entry = await getLibraryEntry(userId, result.entryId);
  if (!entry) throw new Error('imported entry could not be read back');

  return { entry, created: result.created };
}

/**
 * Imports a book for one reader. The operation is idempotent: the same work
 * yields one entry per reader, and the same ISBN yields one edition. A unique
 * violation means a concurrent import won the race, so the whole unit of work
 * is retried and will observe the row the other request created.
 */
export async function importBook(
  userId: string,
  input: ImportBookInput,
): Promise<ImportBookResult> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await importOnce(userId, input);
      return result;
    } catch (error) {
      if (!isPgError(error, PG_UNIQUE_VIOLATION) || attempt === 2) throw error;
    }
  }

  throw new Error('import did not complete');
}
