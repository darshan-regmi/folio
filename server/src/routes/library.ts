import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import {
  importBookSchema,
  libraryEntryUpdateSchema,
  libraryQuerySchema,
  progressUpdateSchema,
} from '@folio/shared';

import { withUserTx } from '../db/client';
import { PG_FOREIGN_KEY_VIOLATION, isPgError } from '../db/errors';
import { editions, libraryEntries } from '../db/schema';
import type { LibraryEntryRow } from '../db/schema';
import { badRequest, notFound } from '../errors';
import { readJson, readQuery, requireAuth, requireProfile } from '../http/middleware';
import { uuidParam } from '../http/params';
import { importBook } from '../repos/import';
import { getLibraryEntry, listLibrary } from '../repos/library';
import type { AppEnv } from '../types';

const libraryRoutes = new Hono<AppEnv>();

libraryRoutes.use('*', requireAuth, requireProfile);

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

libraryRoutes.get('/', async (c) => {
  const profile = c.get('profile');
  const query = readQuery(c, libraryQuerySchema);
  const page = await listLibrary(profile.id, query);
  return c.json({ data: page });
});

libraryRoutes.post('/', async (c) => {
  const input = await readJson(c, importBookSchema);
  const profile = c.get('profile');
  const result = await importBook(profile.id, input);

  // 200 means the work was already in this reader's library; the import is
  // idempotent rather than an error.
  return c.json({ data: result.entry }, result.created ? 201 : 200);
});

libraryRoutes.get('/:id', async (c) => {
  const id = uuidParam(c.req.param('id'), 'library entry id');
  const profile = c.get('profile');

  const entry = await getLibraryEntry(profile.id, id);
  if (!entry) throw notFound('That book is not in your library.');
  return c.json({ data: entry });
});

libraryRoutes.patch('/:id', async (c) => {
  const id = uuidParam(c.req.param('id'), 'library entry id');
  const input = await readJson(c, libraryEntryUpdateSchema);
  const profile = c.get('profile');

  try {
    await withUserTx(profile.id, async (tx) => {
      const [existing] = await tx
        .select()
        .from(libraryEntries)
        .where(and(eq(libraryEntries.id, id), eq(libraryEntries.userId, profile.id)))
        .limit(1);

      if (!existing) throw notFound('That book is not in your library.');

      const patch: Partial<LibraryEntryRow> = { updatedAt: new Date() };

      if (input.ownershipStatus !== undefined) patch.ownershipStatus = input.ownershipStatus;
      if (input.rating !== undefined) patch.rating = input.rating;
      if (input.notes !== undefined) patch.notes = input.notes;
      if (input.isFavorite !== undefined) patch.isFavorite = input.isFavorite;
      if (input.editionId !== undefined) patch.editionId = input.editionId;
      if (input.startedOn !== undefined) patch.startedOn = input.startedOn;
      if (input.finishedOn !== undefined) patch.finishedOn = input.finishedOn;

      if (input.readingStatus !== undefined) {
        patch.readingStatus = input.readingStatus;

        // Reading dates are derived once, so progress history stays coherent
        // even when the reader only taps a status.
        if (input.readingStatus === 'finished') {
          const finishedOn = input.finishedOn ?? existing.finishedOn ?? today();
          patch.finishedOn = finishedOn;
          patch.startedOn = input.startedOn ?? existing.startedOn ?? finishedOn;
        } else if (input.readingStatus === 'reading') {
          patch.startedOn = input.startedOn ?? existing.startedOn ?? today();
        }
      }

      await tx
        .update(libraryEntries)
        .set(patch)
        .where(and(eq(libraryEntries.id, id), eq(libraryEntries.userId, profile.id)));
    });
  } catch (error) {
    if (isPgError(error, PG_FOREIGN_KEY_VIOLATION)) {
      throw badRequest('That edition does not belong to this book.');
    }
    throw error;
  }

  const entry = await getLibraryEntry(profile.id, id);
  if (!entry) throw notFound('That book is not in your library.');
  return c.json({ data: entry });
});

libraryRoutes.post('/:id/progress', async (c) => {
  const id = uuidParam(c.req.param('id'), 'library entry id');
  const input = await readJson(c, progressUpdateSchema);
  const profile = c.get('profile');

  await withUserTx(profile.id, async (tx) => {
    const [existing] = await tx
      .select()
      .from(libraryEntries)
      .where(and(eq(libraryEntries.id, id), eq(libraryEntries.userId, profile.id)))
      .limit(1);

    if (!existing) throw notFound('That book is not in your library.');

    let pageCount: number | null = null;
    if (existing.editionId) {
      const [edition] = await tx
        .select({ pageCount: editions.pageCount })
        .from(editions)
        .where(eq(editions.id, existing.editionId))
        .limit(1);
      pageCount = edition?.pageCount ?? null;
    }

    let pages = input.page ?? existing.progressPages ?? null;
    let percent = input.percent;

    if (input.page !== undefined) {
      if (!pageCount) {
        throw badRequest('This edition has no page count, so record progress as a percentage.');
      }
      if (input.page > pageCount) {
        throw badRequest(`This edition has ${pageCount} pages.`);
      }
      percent = Math.round((input.page / pageCount) * 100);
    }

    if (input.percent !== undefined) {
      percent = Math.round(input.percent);
      if (pageCount) pages = Math.round((percent / 100) * pageCount);
    }

    const clamped = percent === undefined ? undefined : Math.min(100, Math.max(0, percent));
    const nextPages = pages === null ? null : Math.max(0, pages);

    await tx
      .update(libraryEntries)
      .set({
        progressPages: nextPages,
        progressPercent: clamped ?? existing.progressPercent,
        updatedAt: new Date(),
        ...(existing.readingStatus === 'unread' || existing.readingStatus === 'want_to_read'
          ? { readingStatus: 'reading' as const, startedOn: existing.startedOn ?? today() }
          : {}),
      })
      .where(and(eq(libraryEntries.id, id), eq(libraryEntries.userId, profile.id)));
  });

  const entry = await getLibraryEntry(profile.id, id);
  if (!entry) throw notFound('That book is not in your library.');
  return c.json({ data: entry });
});

libraryRoutes.delete('/:id', async (c) => {
  const id = uuidParam(c.req.param('id'), 'library entry id');
  const profile = c.get('profile');

  await withUserTx(profile.id, async (tx) => {
    const [row] = await tx
      .delete(libraryEntries)
      .where(and(eq(libraryEntries.id, id), eq(libraryEntries.userId, profile.id)))
      .returning({ id: libraryEntries.id });

    if (!row) throw notFound('That book is not in your library.');
  });

  return c.body(null, 204);
});

export default libraryRoutes;
