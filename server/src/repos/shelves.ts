import { sql } from 'drizzle-orm';
import type { ShelfDetailDto, ShelfSummaryDto } from '@folio/shared';

import { withUserTx } from '../db/client';

interface ShelfRowRaw {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  visibility: ShelfSummaryDto['visibility'];
  sort_mode: ShelfSummaryDto['sortMode'];
  position: number;
  created_at: string | Date;
  updated_at: string | Date;
  entry_count: number | string;
  cover_urls: unknown;
  share_token: string;
}

function toCoverUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function toSummary(row: ShelfRowRaw): ShelfSummaryDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    visibility: row.visibility,
    sortMode: row.sort_mode,
    position: row.position,
    entryCount: Number(row.entry_count),
    coverUrls: toCoverUrls(row.cover_urls),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

async function selectShelves(
  userId: string,
  shelfId: string | null,
): Promise<ShelfRowRaw[]> {
  return withUserTx(userId, async (tx) => {
    const result = await tx.execute(sql`
      select
        s.id,
        s.name,
        s.slug,
        s.description,
        s.visibility,
        s.sort_mode,
        s.position,
        s.created_at,
        s.updated_at,
        s.share_token::text as share_token,
        (select count(*) from shelf_entries se where se.shelf_id = s.id) as entry_count,
        coalesce((
          select jsonb_agg(c.cover)
          from (
            select coalesce(e.cover_url, w.cover_url) as cover
            from shelf_entries se
            join library_entries le on le.id = se.library_entry_id
            join works w on w.id = le.work_id
            left join editions e on e.id = le.edition_id
            where se.shelf_id = s.id
              and coalesce(e.cover_url, w.cover_url) is not null
            order by se.position, se.added_at
            limit 4
          ) c
        ), '[]'::jsonb) as cover_urls
      from shelves s
      where s.user_id = ${userId}
        and (${shelfId}::uuid is null or s.id = ${shelfId}::uuid)
      order by s.position asc, s.created_at asc
    `);

    return result.rows as unknown as ShelfRowRaw[];
  });
}

export async function listShelves(userId: string): Promise<ShelfSummaryDto[]> {
  const rows = await selectShelves(userId, null);
  return rows.map(toSummary);
}

/**
 * Single-shelf read for the owner. Unlike the list endpoints this includes the
 * share token: unlisted shelves are reachable only through that capability, so
 * the owner needs a way to fetch it.
 */
export async function getShelf(
  userId: string,
  shelfId: string,
): Promise<ShelfDetailDto | null> {
  const [row] = await selectShelves(userId, shelfId);
  if (!row) return null;
  return { ...toSummary(row), shareToken: row.share_token };
}
