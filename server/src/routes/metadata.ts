import { normalizeIsbn, type MetadataLookupDto } from '@folio/shared';
import { Hono } from 'hono';

import { badRequest, notFound } from '../errors';
import { requireAuth, requireProfile } from '../http/middleware';
import { lookupIsbn } from '../metadata/service';
import type { AppEnv } from '../types';

const metadataRoutes = new Hono<AppEnv>();

metadataRoutes.use('*', requireAuth, requireProfile);

metadataRoutes.get('/isbn/:isbn', async (c) => {
  const isbn = normalizeIsbn(c.req.param('isbn'));
  if (!isbn) {
    throw badRequest('Enter a valid ISBN-10 or ISBN-13.');
  }

  const profile = c.get('profile');
  const result = await lookupIsbn(profile.id, isbn);

  if (!result) {
    throw notFound('No book found for that ISBN.');
  }

  const data: MetadataLookupDto = {
    isbn13: isbn.isbn13,
    isbn10: isbn.isbn10,
    provider: result.provider,
    externalId: result.externalId,
    workExternalId: result.workExternalId,
    work: result.work,
    edition: {
      ...result.edition,
      isbn10: isbn.isbn10,
      isbn13: isbn.isbn13,
    },
  };

  return c.json({ data });
});

export default metadataRoutes;
