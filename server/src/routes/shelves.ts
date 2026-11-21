import { and, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import {
  shelfCreateSchema,
  shelfEntryCreateSchema,
  shelfReorderSchema,
  shelfUpdateSchema,
} from '@folio/shared';

import { withUserTx } from '../db/client';
import { PG_UNIQUE_VIOLATION, isPgError } from '../db/errors';
import { libraryEntries, shelfEntries, shelves } from '../db/schema';
import type { ShelfRow } from '../db/schema';
import { badRequest, conflict, notFound } from '../errors';
import { toShelfDto } from '../http/mappers';
import { readJson, requireAuth, requireProfile } from '../http/middleware';
import { uuidParam } from '../http/params';
import { getShelf, listShelves } from '../repos/shelves';
import { slugifyShelfName, withSlugSuffix } from '../services/slug';
import type { AppEnv } from '../types';

const shelfRoutes = new Hono<AppEnv>();

shelfRoutes.use('*', requireAuth, requireProfile);

shelfRoutes.get('/', async (c) => {
  const profile = c.get('profile');
  const items = await listShelves(profile.id);
  return c.json({ data: items });
});

shelfRoutes.post('/', async (c) => {
  const input = await readJson(c, shelfCreateSchema);
  const profile = c.get('profile');
  const baseSlug = slugifyShelfName(input.name);

  // Retry at the transaction level: a unique violation aborts the transaction,
  // so the next attempt needs a fresh one.
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const created = await withUserTx(profile.id, async (tx) => {
        const positionResult = await tx
          .select({ next: sql<number>`coalesce(max(${shelves.position}) + 1, 0)` })
          .from(shelves);

        const [row] = await tx
          .insert(shelves)
          .values({
            userId: profile.id,
            name: input.name,
            slug: withSlugSuffix(baseSlug, attempt),
            description: input.description ?? null,
            visibility: input.visibility ?? profile.defaultShelfVisibility,
            sortMode: input.sortMode ?? 'manual',
            position: Number(positionResult[0]?.next ?? 0),
          })
          .returning();

        if (!row) throw badRequest('Shelf could not be created.');
        return row;
      });

      return c.json({ data: toShelfDto(created) }, 201);
    } catch (error) {
      if (!isPgError(error, PG_UNIQUE_VIOLATION)) throw error;
    }
  }

  throw conflict('Could not create a unique shelf link. Try a different name.');
});

shelfRoutes.get('/:id', async (c) => {
  const id = uuidParam(c.req.param('id'));
  const profile = c.get('profile');

  const shelf = await getShelf(profile.id, id);
  if (!shelf) throw notFound('Shelf not found.');
  return c.json({ data: shelf });
});

shelfRoutes.patch('/:id', async (c) => {
  const id = uuidParam(c.req.param('id'));
  const input = await readJson(c, shelfUpdateSchema);
  const profile = c.get('profile');

  const patch = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  );

  if (Object.keys(patch).length === 0) {
    return c.body(null, 204);
  }

  await withUserTx(profile.id, async (tx) => {
    const [row] = await tx
      .update(shelves)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(shelves.id, id), eq(shelves.userId, profile.id)))
      .returning({ id: shelves.id });

    if (!row) throw notFound('Shelf not found.');
  });

  return c.body(null, 204);
});

shelfRoutes.delete('/:id', async (c) => {
  const id = uuidParam(c.req.param('id'));
  const profile = c.get('profile');

  await withUserTx(profile.id, async (tx) => {
    const [row] = await tx
      .delete(shelves)
      .where(and(eq(shelves.id, id), eq(shelves.userId, profile.id)))
      .returning({ id: shelves.id });

    if (!row) throw notFound('Shelf not found.');
  });

  return c.body(null, 204);
});

shelfRoutes.post('/:id/entries', async (c) => {
  const shelfId = uuidParam(c.req.param('id'), 'shelf id');
  const input = await readJson(c, shelfEntryCreateSchema);
  const profile = c.get('profile');

  await withUserTx(profile.id, async (tx) => {
    const [shelf] = await tx
      .select({ id: shelves.id })
      .from(shelves)
      .where(and(eq(shelves.id, shelfId), eq(shelves.userId, profile.id)))
      .limit(1);

    if (!shelf) throw notFound('Shelf not found.');

    const [entry] = await tx
      .select({ id: libraryEntries.id })
      .from(libraryEntries)
      .where(eq(libraryEntries.id, input.libraryEntryId))
      .limit(1);

    if (!entry) throw notFound('That book is not in your library.');

    const positionResult = await tx
      .select({ next: sql<number>`coalesce(max(${shelfEntries.position}) + 1, 0)` })
      .from(shelfEntries)
      .where(eq(shelfEntries.shelfId, shelfId));

    await tx
      .insert(shelfEntries)
      .values({
        shelfId,
        libraryEntryId: input.libraryEntryId,
        userId: profile.id,
        position: Number(positionResult[0]?.next ?? 0),
      })
      .onConflictDoNothing();
  });

  return c.body(null, 204);
});

shelfRoutes.delete('/:id/entries/:entryId', async (c) => {
  const shelfId = uuidParam(c.req.param('id'), 'shelf id');
  const entryId = uuidParam(c.req.param('entryId'), 'entry id');
  const profile = c.get('profile');

  await withUserTx(profile.id, async (tx) => {
    const [row] = await tx
      .delete(shelfEntries)
      .where(
        and(
          eq(shelfEntries.shelfId, shelfId),
          eq(shelfEntries.libraryEntryId, entryId),
          eq(shelfEntries.userId, profile.id),
        ),
      )
      .returning({ shelfId: shelfEntries.shelfId });

    if (!row) throw notFound('That book is not on this shelf.');
  });

  return c.body(null, 204);
});

shelfRoutes.patch('/:id/entries/reorder', async (c) => {
  const shelfId = uuidParam(c.req.param('id'), 'shelf id');
  const input = await readJson(c, shelfReorderSchema);
  const profile = c.get('profile');

  await withUserTx(profile.id, async (tx) => {
    const current = await tx
      .select({ libraryEntryId: shelfEntries.libraryEntryId })
      .from(shelfEntries)
      .where(eq(shelfEntries.shelfId, shelfId));

    if (current.length === 0) throw notFound('Shelf not found.');

    const onShelf = new Set(current.map((row) => row.libraryEntryId));
    const unknown = input.orderedEntryIds.find((entryId) => !onShelf.has(entryId));
    if (unknown) {
      throw badRequest('Reorder list includes a book that is not on this shelf.');
    }

    for (const [index, entryId] of input.orderedEntryIds.entries()) {
      await tx
        .update(shelfEntries)
        .set({ position: index })
        .where(
          and(eq(shelfEntries.shelfId, shelfId), eq(shelfEntries.libraryEntryId, entryId)),
        );
    }
  });

  return c.body(null, 204);
});

export default shelfRoutes;
export type { ShelfRow };
