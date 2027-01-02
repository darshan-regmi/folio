import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { z } from 'zod';

import { getIdTokenVerifier } from '../auth/verify';
import { resolveProfile } from '../db/client';
import { ApiError, badRequest, unauthorized } from '../errors';
import type { AppEnv } from '../types';

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header('authorization') ?? '';
  const [scheme, token] = header.split(' ');

  if (!token || scheme?.toLowerCase() !== 'bearer') {
    throw unauthorized('Send a Firebase ID token as a bearer token.');
  }

  try {
    const identity = await getIdTokenVerifier()(token);
    c.set('auth', identity);
  } catch {
    // Never surface token details; they help attackers and confuse readers.
    throw unauthorized('Your session has expired. Sign in again.');
  }

  await next();
});

/**
 * Loads (and on first sign-in creates) the reader profile for the verified
 * identity. Handlers then use `withUserTx(profile.id, ...)` for all data access.
 */
export const requireProfile = createMiddleware<AppEnv>(async (c, next) => {
  // No profile, and no data access, until the address is proven.
  if (!c.get('auth').emailVerified) {
    throw new ApiError(403, 'email_unverified', 'Verify your email address first.');
  }
  const profile = await resolveProfile(c.get('auth').uid);
  c.set('profile', profile);
  await next();
});

export async function readJson<T extends z.ZodType>(
  c: Context<AppEnv>,
  schema: T,
): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw badRequest('Request body must be valid JSON.');
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    throw badRequest('Check the submitted fields.', result.error.issues);
  }
  return result.data;
}

export function readQuery<T extends z.ZodType>(c: Context<AppEnv>, schema: T): z.infer<T> {
  const result = schema.safeParse(c.req.query());
  if (!result.success) {
    throw badRequest('Invalid query parameters.', result.error.issues);
  }
  return result.data;
}
