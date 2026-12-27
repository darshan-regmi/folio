import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';

import { getAllowedOrigins } from './env';
import { ApiError } from './errors';
import healthRoutes from './routes/health';
import libraryRoutes from './routes/library';
import meRoutes from './routes/me';
import metadataRoutes from './routes/metadata';
import publicRoutes from './routes/public';
import shelfRoutes from './routes/shelves';
import type { AppEnv } from './types';

export function createApp() {
  const app = new Hono<AppEnv>();

  app.use('*', async (c, next) => {
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    c.set('requestId', requestId);

    await next();

    c.header('x-request-id', requestId);
    c.header('x-content-type-options', 'nosniff');
    c.header('referrer-policy', 'no-referrer');
  });

  app.use(
    '*',
    cors({
      origin: (origin) => {
        // Native apps send no Origin header. Browsers get an allowlist.
        if (!origin) return undefined;
        return getAllowedOrigins().includes(origin) ? origin : undefined;
      },
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key', 'X-Request-Id'],
      exposeHeaders: ['X-Request-Id'],
      maxAge: 600,
    }),
  );

  app.get('/', (c) => c.json({ name: 'folio-api', version: 1 }));

  app.route('/v1/health', healthRoutes);
  app.route('/v1/me', meRoutes);
  app.route('/v1/library', libraryRoutes);
  app.route('/v1/shelves', shelfRoutes);
  app.route('/v1/metadata', metadataRoutes);
  app.route('/v1/public', publicRoutes);

  app.notFound((c) =>
    c.json({ error: { code: 'not_found', message: 'Route not found.' } }, 404),
  );

  app.onError((error, c) => {
    if (error instanceof ApiError) {
      return c.json(
        {
          error: {
            code: error.code,
            message: error.message,
            ...(error.details === undefined ? {} : { details: error.details }),
          },
        },
        error.status,
      );
    }

    if (error instanceof HTTPException) {
      return c.json(
        { error: { code: 'http_error', message: error.message } },
        error.status,
      );
    }

    console.error(
      JSON.stringify({
        level: 'error',
        requestId: c.get('requestId'),
        name: error instanceof Error ? error.name : 'UnknownError',
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      }),
    );

    return c.json(
      { error: { code: 'internal_error', message: 'Something went wrong.' } },
      500,
    );
  });

  return app;
}
