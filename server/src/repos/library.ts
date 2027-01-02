import { sql } from 'drizzle-orm';
import type {
  LibraryEntryDto,
  LibrarySortMode,
  OwnershipStatus,
  PageDto,
  ReadingStatus,
} from '@folio/shared';
import { DEFAULT_PAGE_SIZE } from '@folio/shared';

import { withUserTx } from '../db/client';
import { toLibraryEntryDto, type LibraryRow } from '../http/mappers';
import { decodeCursor, encodeCursor } from '../services/cursor';

export interface LibraryListQuery {
  status?: ReadingStatus;
  ownership?: OwnershipStatus;
  shelfId?: string;
  sort?: LibrarySortMode;
  cursor?: string;
  limit?: number;
}

const LIBRARY_SELECT = sql`
  select
    le.id,
    le.work_id,
    w.title as work_title,
    w.subtitle as work_subtitle,
    w.description as work_description,
    w.first_published_year,
    coalesce(e.cover_url, w.cover_url) as cover_url,
    le.ownership_status,
    le.reading_status,
    le.progress_pages,
    le.progress_percent,
    le.rating,
    le.is_favorite,
    le.notes,
    le.started_on,
    le.finished_on,
    le.added_at,
    le.updated_at,
    coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name) order by wa.position, a.name)
      from work_authors wa
      join authors a on a.id = wa.author_id
      where wa.work_id = w.id and wa.role = 'author'
    ), '[]'::jsonb) as authors,
    coalesce((
      select jsonb_agg(se.shelf_id)
      from shelf_entries se
      where se.library_entry_id = le.id
    ), '[]'::jsonb) as shelf_ids,
    e.id as edition_id,
    e.work_id as edition_work_id,
    e.title as edition_title,
    e.publisher as edition_publisher,
    e.published_year as edition_published_year,
    e.format as edition_format,
    e.page_count as edition_page_count,
    e.language as edition_language,
    e.isbn10 as edition_isbn10,
    e.isbn13 as edition_isbn13,
    e.cover_url as edition_cover_url
  from library_entries le
  join works w on w.id = le.work_id
  left join editions e on e.id = le.edition_id
`;

const ORDER_BY: Record<LibrarySortMode, ReturnType<typeof sql.raw>> = {
  recent: sql.raw('le.added_at desc, le.id desc'),
  title: sql.raw('w.title asc, le.id asc'),
  author: sql.raw(
    `(select a.name from work_authors wa join authors a on a.id = wa.author_id
      where wa.work_id = w.id and wa.role = 'author'
      order by wa.position limit 1) asc nulls last, w.title asc`,
  ),
  rating: sql.raw('le.rating desc nulls last, w.title asc'),
};

export async function listLibrary(
  userId: string,
  query: LibraryListQuery,
): Promise<PageDto<LibraryEntryDto>> {
  const limit = query.limit ?? DEFAULT_PAGE_SIZE;
  const offset = decodeCursor(query.cursor);
  const sort = query.sort ?? 'recent';

  const conditions = [sql`le.user_id = ${userId}`];
  if (query.status) conditions.push(sql`le.reading_status = ${query.status}`);
  if (query.ownership) conditions.push(sql`le.ownership_status = ${query.ownership}`);
  if (query.shelfId) {
    conditions.push(
      sql`exists (select 1 from shelf_entries se where se.library_entry_id = le.id and se.shelf_id = ${query.shelfId})`,
    );
  }

  const where = sql.join(conditions, sql` and `);
  // A shelf lists its books in the owner's own order unless a sort is asked for.
  const order =
    query.shelfId && !query.sort
      ? sql`(select se.position from shelf_entries se where se.library_entry_id = le.id and se.shelf_id = ${query.shelfId}) asc, le.id asc`
      : ORDER_BY[sort];

  return withUserTx(userId, async (tx) => {
    const result = await tx.execute(
      sql`${LIBRARY_SELECT} where ${where} order by ${order} limit ${limit + 1} offset ${offset}`,
    );

    const rows = result.rows as unknown as LibraryRow[];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    return {
      items: page.map(toLibraryEntryDto),
      nextCursor: hasMore ? encodeCursor(offset + limit) : null,
    };
  });
}

/** Returns one entry in the same shape as the library list, or null. */
export async function getLibraryEntry(
  userId: string,
  entryId: string,
): Promise<LibraryEntryDto | null> {
  return withUserTx(userId, async (tx) => {
    const result = await tx.execute(
      sql`${LIBRARY_SELECT} where le.user_id = ${userId} and le.id = ${entryId} limit 1`,
    );
    const row = (result.rows as unknown as LibraryRow[])[0];
    return row ? toLibraryEntryDto(row) : null;
  });
}
