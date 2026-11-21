import { Hono } from 'hono';

import { pingDatabase } from '../db/client';

const healthRoutes = new Hono();

healthRoutes.get('/', async (c) => {
  try {
    await pingDatabase();
    return c.json({ status: 'ok', database: 'ok' });
  } catch {
    // Never surface connection details; this endpoint is public.
    return c.json({ status: 'degraded', database: 'unavailable' }, 503);
  }
});

export default healthRoutes;
