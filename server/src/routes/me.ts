import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { profileUpdateSchema } from '@folio/shared';

import { withUserTx } from '../db/client';
import { PG_CHECK_VIOLATION, PG_UNIQUE_VIOLATION, isPgError } from '../db/errors';
import { profiles } from '../db/schema';
import { badRequest, conflict } from '../errors';
import { toProfileDto } from '../http/mappers';
import { readJson, requireAuth, requireProfile } from '../http/middleware';
import type { AppEnv } from '../types';

const me = new Hono<AppEnv>();

me.use('*', requireAuth, requireProfile);

me.get('/', (c) => c.json({ data: toProfileDto(c.get('profile')) }));

me.patch('/', async (c) => {
  const input = await readJson(c, profileUpdateSchema);
  const profile = c.get('profile');

  const patch = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  );

  if (Object.keys(patch).length === 0) {
    return c.json({ data: toProfileDto(profile) });
  }

  try {
    const updated = await withUserTx(profile.id, async (tx) => {
      const [row] = await tx
        .update(profiles)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(profiles.id, profile.id))
        .returning();
      return row;
    });

    if (!updated) throw badRequest('Profile could not be updated.');

    return c.json({ data: toProfileDto(updated) });
  } catch (error) {
    if (isPgError(error, PG_UNIQUE_VIOLATION)) {
      throw conflict('That username is already taken.');
    }
    if (isPgError(error, PG_CHECK_VIOLATION)) {
      throw badRequest('That value is not allowed here.');
    }
    throw error;
  }
});

export default me;
