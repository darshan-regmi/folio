import { sql } from 'drizzle-orm';
import type { ExtractTablesWithRelations } from 'drizzle-orm';
import { drizzle, type NodePgDatabase, type NodePgQueryResultHKT } from 'drizzle-orm/node-postgres';
import type { PgTransaction } from 'drizzle-orm/pg-core';
import { Pool } from 'pg';

import { getEnv } from '../env';
import * as schema from './schema';
import type { ProfileRow } from './schema';

export type Db = NodePgDatabase<typeof schema>;
export type Tx = PgTransaction<
  NodePgQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: getEnv().DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      application_name: 'folio-api',
    });
  }
  return pool;
}

function getDb(): Db {
  return drizzle(getPool(), { schema });
}

/**
 * Runs a request as an authenticated reader.
 *
 * The connection role is the database owner, which bypasses RLS. Dropping to
 * `folio_app` inside the transaction makes every user-scoped policy apply, and
 * setting `app.user_id` gives those policies their identity. Both settings are
 * transaction-local, so a pooled connection can never leak them to the next
 * request. If a caller forgets to scope a query, RLS returns zero rows rather
 * than another reader's data.
 */
export async function withUserTx<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql.raw('set local role folio_app'));
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    return fn(tx as unknown as Tx);
  });
}

/**
 * Runs a request as the unauthenticated public reader. `folio_public` has no
 * table privileges; it may only execute the curated public functions.
 */
export async function withPublicTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql.raw('set local role folio_public'));
    return fn(tx as unknown as Tx);
  });
}

/** Owner-level connection used only for health checks and diagnostics. */
export async function pingDatabase(): Promise<void> {
  await getPool().query('select 1');
}

/**
 * Owner-level transaction for maintenance tasks and integration tests.
 * Never call this from a request handler: it bypasses RLS.
 */
export async function withOwnerTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return getDb().transaction(async (tx) => fn(tx as unknown as Tx));
}

function toDate(value: unknown): Date {
  return value instanceof Date ? value : new Date(String(value));
}

function toNullableString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function mapProfileRow(row: Record<string, unknown>): ProfileRow {
  return {
    id: String(row.id),
    authUid: String(row.auth_uid),
    authProvider: String(row.auth_provider),
    username: String(row.username),
    displayName: toNullableString(row.display_name),
    bio: toNullableString(row.bio),
    avatarPath: toNullableString(row.avatar_path),
    visibility: row.visibility as ProfileRow['visibility'],
    defaultShelfVisibility: row.default_shelf_visibility as ProfileRow['defaultShelfVisibility'],
    themeId: String(row.theme_id),
    appearance: String(row.appearance),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

/**
 * Resolves a verified Firebase UID to a profile, creating one on first sign-in.
 * Runs through a SECURITY DEFINER function because the caller does not know its
 * profile id yet, so RLS has no identity to apply.
 */
export async function resolveProfile(authUid: string): Promise<ProfileRow> {
  const result = await getDb().execute(sql`select * from public.resolve_profile(${authUid})`);
  const row = result.rows[0] as Record<string, unknown> | undefined;
  if (!row) {
    throw new Error('resolve_profile returned no row');
  }
  return mapProfileRow(row);
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
