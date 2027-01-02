import { randomUUID } from 'node:crypto';

import { inArray, sql } from 'drizzle-orm';
import { generateKeyPair, SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { isbn13CheckDigit, normalizeIsbn } from '@folio/shared';
import type {
  ImportBookInput,
  LibraryEntryDto,
  ProfileDto,
  ShelfSummaryDto,
} from '@folio/shared';

import { createApp } from './app';
import { createIdTokenVerifier, setIdTokenVerifierForTests } from './auth/verify';
import { closeDatabase, withOwnerTx } from './db/client';
import { editions, libraryEntries, profiles, works } from './db/schema';

const PROJECT_ID = 'folio-test';
const ISSUER = `https://securetoken.google.com/${PROJECT_ID}`;
const suffix = randomUUID().replace(/-/g, '').slice(0, 8);
const uidA = `test-a-${suffix}`;
const uidB = `test-b-${suffix}`;
const workTitle = `Test Work ${suffix}`;
const secretNote = `secret-note-${suffix}`;
const importTitle = `Imported Work ${suffix}`;
const importAuthor = `Import Author ${suffix}`;

const describeWithDatabase = process.env.DATABASE_URL ? describe : describe.skip;

const isbnSuffix = randomUUID().replace(/\D/g, '').padEnd(10, '0').slice(0, 10);

/** Builds a checksum-valid ISBN-13 so the import route accepts the fixture. */
function makeIsbn13(seed: string): string {
  const digits = seed.replace(/\D/g, '').padEnd(9, '0').slice(0, 9);
  const first12 = `978${digits}`;
  return `${first12}${isbn13CheckDigit(first12)}`;
}

const importIsbn13 = makeIsbn13(suffix);
const secondImportIsbn13 = makeIsbn13(`${suffix}2`);
const importIsbn10 = normalizeIsbn(importIsbn13)?.isbn10 ?? null;

describeWithDatabase('api integration', () => {
  let app: ReturnType<typeof createApp>;
  let tokenA = '';
  let tokenB = '';
  let profileA: ProfileDto;
  let shelf: ShelfSummaryDto;
  let libraryEntryId = '';
  let importedEntryId = '';
  let importedWorkId = '';
  let importedEditionId = '';
  let firstImportPayload: ImportBookInput;

  let tokenUnverified: string;

  beforeAll(async () => {
    const pair = await generateKeyPair('RS256');
    setIdTokenVerifierForTests(
      createIdTokenVerifier({ projectId: PROJECT_ID, keys: async () => pair.publicKey }),
    );

    async function sign(uid: string, emailVerified = true) {
      return new SignJWT({
        email: `${uid}@example.com`,
        email_verified: emailVerified,
        firebase: { sign_in_provider: 'password' },
      })
        .setProtectedHeader({ alg: 'RS256' })
        .setIssuer(ISSUER)
        .setAudience(PROJECT_ID)
        .setSubject(uid)
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(pair.privateKey);
    }

    tokenA = await sign(uidA);
    tokenB = await sign(uidB);
    tokenUnverified = await sign(`${uidA}-unverified`, false);
    app = createApp();
  });

  afterAll(async () => {
    await withOwnerTx(async (tx) => {
      await tx.delete(profiles).where(inArray(profiles.authUid, [uidA, uidB]));
      await tx.delete(works).where(inArray(works.title, [workTitle, importTitle]));
    });
    setIdTokenVerifierForTests(null);
    await closeDatabase();
  });

  async function api(
    path: string,
    init: { method?: string; body?: unknown; token?: string } = {},
  ) {
    const headers = new Headers();
    if (init.token) headers.set('authorization', `Bearer ${init.token}`);
    if (init.body !== undefined) headers.set('content-type', 'application/json');

    return app.request(path, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  }

  it('rejects requests without a token', async () => {
    const response = await api('/v1/library');
    expect(response.status).toBe(401);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('unauthorized');
  });

  it('rejects a malformed token', async () => {
    const response = await api('/v1/me', { token: 'not-a-jwt' });
    expect(response.status).toBe(401);
  });

  it('refuses an account whose email is not verified', async () => {
    const response = await api('/v1/me', { token: tokenUnverified });
    expect(response.status).toBe(403);
  });

  it('reports whether a username is free', async () => {
    const free = await api(`/v1/public/username/free_${Date.now()}`);
    expect(await free.json()).toEqual({ data: { available: true } });

    const me = (await (await api('/v1/me', { token: tokenA })).json()) as { data: ProfileDto };
    const taken = await api(`/v1/public/username/${me.data.username}`);
    expect(await taken.json()).toEqual({ data: { available: false } });
  });

  it('creates a profile on first authenticated request', async () => {
    const response = await api('/v1/me', { token: tokenA });
    expect(response.status).toBe(200);

    const body = (await response.json()) as { data: ProfileDto };
    profileA = body.data;
    expect(profileA.username).toMatch(/^reader_[0-9a-f]{8}$/);
    expect(profileA.visibility).toBe('private');
    expect(profileA.themeId).toBe('paper');
  });

  it('is idempotent for the same identity', async () => {
    const response = await api('/v1/me', { token: tokenA });
    const body = (await response.json()) as { data: ProfileDto };
    expect(body.data.id).toBe(profileA.id);
  });

  it('updates profile fields', async () => {
    const response = await api('/v1/me', {
      method: 'PATCH',
      token: tokenA,
      body: { displayName: 'Ada Lovelace', username: `ada_${suffix}` },
    });
    expect(response.status).toBe(200);

    const body = (await response.json()) as { data: ProfileDto };
    profileA = body.data;
    expect(profileA.displayName).toBe('Ada Lovelace');
    expect(profileA.username).toBe(`ada_${suffix}`);
  });

  it('creates a shelf for its owner only', async () => {
    const created = await api('/v1/shelves', {
      method: 'POST',
      token: tokenA,
      body: { name: 'Winter Reads' },
    });
    expect(created.status).toBe(201);
    shelf = ((await created.json()) as { data: ShelfSummaryDto }).data;
    expect(shelf.slug).toBe('winter-reads');
    expect(shelf.entryCount).toBe(0);

    const mine = await api('/v1/shelves', { token: tokenA });
    expect(((await mine.json()) as { data: ShelfSummaryDto[] }).data).toHaveLength(1);

    const otherProfile = await api('/v1/me', { token: tokenB });
    expect(otherProfile.status).toBe(200);

    const theirs = await api('/v1/shelves', { token: tokenB });
    expect(((await theirs.json()) as { data: ShelfSummaryDto[] }).data).toHaveLength(0);
  });

  it('does not let another reader modify a shelf', async () => {
    const response = await api(`/v1/shelves/${shelf.id}`, {
      method: 'PATCH',
      token: tokenB,
      body: { name: 'Hijacked' },
    });
    expect(response.status).toBe(404);
  });

  it('keeps private profiles out of the public API', async () => {
    const response = await api(`/v1/public/u/${profileA.username}`);
    expect(response.status).toBe(404);
  });

  it('adds a library entry and shelf membership', async () => {
    await withOwnerTx(async (tx) => {
      const [work] = await tx
        .insert(works)
        .values({ title: workTitle, coverUrl: 'https://covers.example/test.jpg' })
        .returning({ id: works.id });
      if (!work) throw new Error('work insert failed');

      const [edition] = await tx
        .insert(editions)
        .values({ workId: work.id, pageCount: 320, isbn13: `978${isbnSuffix}` })
        .returning({ id: editions.id });
      if (!edition) throw new Error('edition insert failed');

      const [entry] = await tx
        .insert(libraryEntries)
        .values({
          userId: profileA.id,
          workId: work.id,
          editionId: edition.id,
          ownershipStatus: 'owned',
          readingStatus: 'reading',
          notes: secretNote,
          progressPages: 0,
          progressPercent: 0,
        })
        .returning({ id: libraryEntries.id });
      if (!entry) throw new Error('entry insert failed');
      libraryEntryId = entry.id;
    });

    const list = await api('/v1/library', { token: tokenA });
    const page = (await list.json()) as { data: { items: LibraryEntryDto[]; nextCursor: string | null } };
    expect(page.data.items).toHaveLength(1);
    expect(page.data.items[0]?.work.title).toBe(workTitle);
    expect(page.data.items[0]?.ownershipStatus).toBe('owned');

    const addToShelf = await api(`/v1/shelves/${shelf.id}/entries`, {
      method: 'POST',
      token: tokenA,
      body: { libraryEntryId },
    });
    expect(addToShelf.status).toBe(204);
  });

  it('records progress from a page number', async () => {
    const response = await api(`/v1/library/${libraryEntryId}/progress`, {
      method: 'POST',
      token: tokenA,
      body: { page: 120 },
    });
    expect(response.status).toBe(200);

    const body = (await response.json()) as { data: LibraryEntryDto };
    expect(body.data.progressPages).toBe(120);
    expect(body.data.progressPercent).toBe(38);
    expect(body.data.readingStatus).toBe('reading');
  });

  it('rejects a page beyond the edition page count', async () => {
    const response = await api(`/v1/library/${libraryEntryId}/progress`, {
      method: 'POST',
      token: tokenA,
      body: { page: 5000 },
    });
    expect(response.status).toBe(400);
  });

  it('rejects updates to books that are not in the library', async () => {
    const response = await api(`/v1/library/${randomUUID()}`, {
      method: 'PATCH',
      token: tokenA,
      body: { rating: 4 },
    });
    expect(response.status).toBe(404);
  });

  it('serves a public profile without leaking library details', async () => {
    await api('/v1/me', { method: 'PATCH', token: tokenA, body: { visibility: 'public' } });
    await api(`/v1/shelves/${shelf.id}`, {
      method: 'PATCH',
      token: tokenA,
      body: { visibility: 'public' },
    });

    const response = await api(`/v1/public/u/${profileA.username}`);
    expect(response.status).toBe(200);

    const raw = await response.text();
    expect(raw).not.toContain(secretNote);
    expect(raw).not.toContain('owned');
    expect(raw).not.toContain('progressPercent');

    const body = JSON.parse(raw) as {
      data: { bookCount: number; shelves: { slug: string; entryCount: number }[] };
    };
    expect(body.data.bookCount).toBe(1);
    expect(body.data.shelves[0]?.slug).toBe('winter-reads');
    expect(body.data.shelves[0]?.entryCount).toBe(1);
  });

  it('lists a shelf in its saved order', async () => {
    const list = async () => {
      const response = await api(`/v1/library?shelfId=${shelf.id}`, { token: tokenA });
      const body = (await response.json()) as { data: { items: { id: string }[] } };
      return body.data.items.map((item) => item.id);
    };
    // A second book, so there is an order to change.
    const secondId = await withOwnerTx(async (tx) => {
      const [work] = await tx
        .insert(works)
        .values({ title: workTitle })
        .returning({ id: works.id });
      const [entry] = await tx
        .insert(libraryEntries)
        .values({ userId: profileA.id, workId: work!.id })
        .returning({ id: libraryEntries.id });
      return entry!.id;
    });
    const added = await api(`/v1/shelves/${shelf.id}/entries`, {
      method: 'POST',
      body: { libraryEntryId: secondId },
      token: tokenA,
    });
    expect(added.status).toBe(204);

    const before = await list();
    expect(before).toEqual([libraryEntryId, secondId]);
    const reversed = [secondId, libraryEntryId];

    const saved = await api(`/v1/shelves/${shelf.id}/entries/reorder`, {
      method: 'PATCH',
      body: { orderedEntryIds: reversed },
      token: tokenA,
    });

    expect(saved.status).toBe(204);
    expect(await list()).toEqual(reversed);
    const removed = await api(`/v1/shelves/${shelf.id}/entries/${secondId}`, {
      method: 'DELETE',
      token: tokenA,
    });
    expect(removed.status).toBe(204);
    await withOwnerTx((tx) => tx.delete(libraryEntries).where(inArray(libraryEntries.id, [secondId])));
  });

  it('serves an unlisted shelf only through its share token', async () => {
    await api(`/v1/shelves/${shelf.id}`, {
      method: 'PATCH',
      token: tokenA,
      body: { visibility: 'unlisted' },
    });

    const profileResponse = await api(`/v1/public/u/${profileA.username}`);
    const profileBody = (await profileResponse.json()) as { data: { shelves: unknown[] } };
    expect(profileBody.data.shelves).toHaveLength(0);

    const detail = await api(`/v1/shelves/${shelf.id}`, { token: tokenA });
    expect(detail.status).toBe(200);
    const detailBody = (await detail.json()) as { data: { shareToken: string } };
    expect(detailBody.data.shareToken).toMatch(/^[0-9a-f-]{36}$/);

    const stored = await withOwnerTx(async (tx) => {
      const result = await tx.execute(
        sql`select share_token::text as token from shelves where id = ${shelf.id}::uuid`,
      );
      return (result.rows[0] as { token: string }).token;
    });
    expect(detailBody.data.shareToken).toBe(stored);

    // The capability is owner-only: other readers get a 404, and list reads
    // never carry the token.
    const foreign = await api(`/v1/shelves/${shelf.id}`, { token: tokenB });
    expect(foreign.status).toBe(404);

    const list = await api('/v1/shelves', { token: tokenA });
    expect(await list.text()).not.toContain('shareToken');

    const shared = await api(`/v1/public/shelf/${stored}`);
    expect(shared.status).toBe(200);

    const missing = await api(`/v1/public/shelf/${randomUUID()}`);
    expect(missing.status).toBe(404);
  });

  it('isolates library reads between readers', async () => {
    const mine = await api('/v1/library', { token: tokenA });
    const mineBody = (await mine.json()) as { data: { items: unknown[] } };
    expect(mineBody.data.items).toHaveLength(1);

    const theirs = await api('/v1/library', { token: tokenB });
    const theirsBody = (await theirs.json()) as { data: { items: unknown[] } };
    expect(theirsBody.data.items).toHaveLength(0);
  });

  it('imports a book and is idempotent for the same reader', async () => {
    firstImportPayload = {
      provider: 'google_books',
      externalId: `volume-${suffix}`,
      workExternalId: null,
      work: {
        title: importTitle,
        authors: [importAuthor],
        subjects: ['Fiction'],
        coverUrl: 'https://covers.example/imported.jpg',
      },
      edition: {
        publisher: 'First Press',
        publishedYear: 2020,
        format: 'paperback',
        pageCount: 250,
        language: 'en',
        isbn10: importIsbn10,
        isbn13: importIsbn13,
        coverUrl: 'https://covers.example/imported.jpg',
      },
      entry: {
        ownershipStatus: 'owned',
        readingStatus: 'reading',
      },
    };

    const first = await api('/v1/library', {
      method: 'POST',
      token: tokenA,
      body: firstImportPayload,
    });
    expect(first.status).toBe(201);

    const firstBody = (await first.json()) as { data: LibraryEntryDto };
    importedEntryId = firstBody.data.id;
    importedWorkId = firstBody.data.work.id;
    importedEditionId = firstBody.data.edition?.id ?? '';

    expect(firstBody.data.work.title).toBe(importTitle);
    expect(firstBody.data.work.authors[0]?.name).toBe(importAuthor);
    expect(firstBody.data.edition?.isbn13).toBe(importIsbn13);
    expect(firstBody.data.edition?.publisher).toBe('First Press');
    expect(firstBody.data.ownershipStatus).toBe('owned');
    expect(firstBody.data.readingStatus).toBe('reading');
    expect(firstBody.data.startedOn).not.toBeNull();

    const second = await api('/v1/library', {
      method: 'POST',
      token: tokenA,
      body: firstImportPayload,
    });
    expect(second.status).toBe(200);

    const secondBody = (await second.json()) as { data: LibraryEntryDto };
    expect(secondBody.data.id).toBe(importedEntryId);
    expect(secondBody.data.work.id).toBe(importedWorkId);
    expect(secondBody.data.edition?.id).toBe(importedEditionId);

    const counts = await withOwnerTx(async (tx) => {
      const result = await tx.execute(sql`
        select
          (select count(*) from works where title = ${importTitle}) as works,
          (select count(*) from editions where isbn13 = ${importIsbn13}) as editions,
          (select count(*) from library_entries
            where user_id = ${profileA.id}::uuid and work_id = ${importedWorkId}::uuid) as entries
      `);
      return result.rows[0] as Record<string, string>;
    });

    expect(Number(counts.works)).toBe(1);
    expect(Number(counts.editions)).toBe(1);
    expect(Number(counts.entries)).toBe(1);
  });

  it('dedupes a work across editions and records provider identifiers', async () => {
    const payload: ImportBookInput = {
      ...firstImportPayload,
      provider: 'open_library',
      externalId: `OL${suffix}M`,
      workExternalId: `OL${suffix}W`,
      work: {
        ...firstImportPayload.work,
        subtitle: 'A Novel',
      },
      edition: {
        ...firstImportPayload.edition,
        isbn10: null,
        isbn13: secondImportIsbn13,
        publisher: 'Second Press',
        publishedYear: 2021,
        format: 'hardcover',
      },
      entry: {},
    };

    const response = await api('/v1/library', {
      method: 'POST',
      token: tokenA,
      body: payload,
    });
    expect(response.status).toBe(200);

    const body = (await response.json()) as { data: LibraryEntryDto };
    expect(body.data.id).toBe(importedEntryId);
    expect(body.data.work.id).toBe(importedWorkId);
    expect(body.data.work.subtitle).toBe('A Novel');
    // The entry keeps the edition the reader first added.
    expect(body.data.edition?.id).toBe(importedEditionId);

    const counts = await withOwnerTx(async (tx) => {
      const result = await tx.execute(sql`
        select
          (select count(*) from works where title = ${importTitle}) as works,
          (select count(*) from editions where work_id = ${importedWorkId}::uuid) as editions,
          (select count(*) from work_external_ids
            where provider = 'open_library' and external_id = ${`OL${suffix}W`}) as work_ids,
          (select count(*) from edition_external_ids
            where provider = 'open_library' and external_id = ${`OL${suffix}M`}) as edition_ids
      `);
      return result.rows[0] as Record<string, string>;
    });

    expect(Number(counts.works)).toBe(1);
    expect(Number(counts.editions)).toBe(2);
    expect(Number(counts.work_ids)).toBe(1);
    expect(Number(counts.edition_ids)).toBe(1);
  });

  it('gives each reader their own entry for the same work', async () => {
    const response = await api('/v1/library', {
      method: 'POST',
      token: tokenB,
      body: {
        ...firstImportPayload,
        entry: { ownershipStatus: 'borrowed', readingStatus: 'want_to_read' },
      },
    });
    expect(response.status).toBe(201);

    const body = (await response.json()) as { data: LibraryEntryDto };
    expect(body.data.id).not.toBe(importedEntryId);
    expect(body.data.work.id).toBe(importedWorkId);
    expect(body.data.edition?.id).toBe(importedEditionId);
    expect(body.data.ownershipStatus).toBe('borrowed');
    expect(body.data.readingStatus).toBe('want_to_read');
  });

  it('serves a single library entry and hides it from other readers', async () => {
    const mine = await api(`/v1/library/${importedEntryId}`, { token: tokenA });
    expect(mine.status).toBe(200);
    const mineBody = (await mine.json()) as { data: LibraryEntryDto };
    expect(mineBody.data.id).toBe(importedEntryId);

    const theirs = await api(`/v1/library/${importedEntryId}`, { token: tokenB });
    expect(theirs.status).toBe(404);
  });

  it('rejects an invalid ISBN and a mismatched pair', async () => {
    const invalid = await api('/v1/library', {
      method: 'POST',
      token: tokenA,
      body: {
        ...firstImportPayload,
        edition: { ...firstImportPayload.edition, isbn10: null, isbn13: '9780061120085' },
      },
    });
    expect(invalid.status).toBe(400);

    const mismatch = await api('/v1/library', {
      method: 'POST',
      token: tokenA,
      body: {
        ...firstImportPayload,
        edition: {
          ...firstImportPayload.edition,
          isbn10: '0140328726',
          isbn13: '9780061120084',
        },
      },
    });
    expect(mismatch.status).toBe(400);
  });

  it('rejects an import onto another reader’s shelf', async () => {
    const response = await api('/v1/library', {
      method: 'POST',
      token: tokenB,
      body: {
        ...firstImportPayload,
        entry: { shelfIds: [shelf.id] },
      },
    });
    expect(response.status).toBe(400);
  });

  it('guards metadata lookup with auth and ISBN validation', async () => {
    const unauthenticated = await api('/v1/metadata/isbn/9780061120084');
    expect(unauthenticated.status).toBe(401);

    // Validation happens before any provider is called, so this stays offline.
    const invalid = await api('/v1/metadata/isbn/not-an-isbn', { token: tokenA });
    expect(invalid.status).toBe(400);
  });
});
