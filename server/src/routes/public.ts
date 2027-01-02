import { usernameSchema } from '@folio/shared';
import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { withPublicTx } from '../db/client';
import { badRequest, notFound } from '../errors';
import type { AppEnv } from '../types';

const publicRoutes = new Hono<AppEnv>();

async function readPublicValue(query: ReturnType<typeof sql>): Promise<unknown> {
  return withPublicTx(async (tx) => {
    const result = await tx.execute(query);
    const row = result.rows[0] as { payload?: unknown } | undefined;
    return row?.payload ?? null;
  });
}

publicRoutes.get('/username/:username', async (c) => {
  const parsed = usernameSchema.safeParse(c.req.param('username'));
  if (!parsed.success) throw badRequest('That username is not allowed.');

  const available = await readPublicValue(
    sql`select public.username_available(${parsed.data}) as payload`,
  );
  return c.json({ data: { available: available === true } });
});

publicRoutes.get('/u/:username', async (c) => {
  const username = c.req.param('username').trim().toLowerCase();
  if (username.length < 3 || username.length > 30) {
    throw notFound('Profile not found.');
  }

  const payload = await readPublicValue(sql`select public.get_public_profile(${username}) as payload`);
  if (!payload) throw notFound('Profile not found.');
  return c.json({ data: payload });
});

publicRoutes.get('/u/:username/s/:slug', async (c) => {
  const username = c.req.param('username').trim().toLowerCase();
  const slug = c.req.param('slug').trim().toLowerCase();

  if (username.length < 3 || username.length > 30 || slug.length < 1 || slug.length > 60) {
    throw notFound('Shelf not found.');
  }

  const payload = await readPublicValue(
    sql`select public.get_public_shelf(${username}, ${slug}) as payload`,
  );
  if (!payload) throw notFound('Shelf not found.');
  return c.json({ data: payload });
});

publicRoutes.get('/shelf/:token', async (c) => {
  const parsed = z.uuid().safeParse(c.req.param('token'));
  if (!parsed.success) throw notFound('Shelf not found.');

  const payload = await readPublicValue(
    sql`select public.get_public_shelf_by_token(${parsed.data}::uuid) as payload`,
  );
  if (!payload) throw notFound('Shelf not found.');
  return c.json({ data: payload });
});

export default publicRoutes;
