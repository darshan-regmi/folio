import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

import '../env';

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlDir = path.join(here, 'sql');
const migrationsFolder = path.join(here, '../../drizzle');

async function applySqlFile(pool: Pool, fileName: string) {
  const sqlText = await readFile(path.join(sqlDir, fileName), 'utf8');
  await pool.query(sqlText);
  console.log(`applied ${fileName}`);
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run migrations.');
  }

  const pool = new Pool({ connectionString, max: 1 });

  try {
    // Roles must exist before privileges are granted; the table migrations run
    // next; policies and functions need the tables, so they run last.
    await applySqlFile(pool, 'roles.sql');
    await migrate(drizzle(pool), { migrationsFolder, migrationsSchema: 'drizzle' });
    console.log('applied drizzle migrations');
    await applySqlFile(pool, 'policies.sql');
    console.log('database is up to date');
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
