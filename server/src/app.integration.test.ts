import { randomUUID } from 'node:crypto';

import { inArray, sql } from 'drizzle-orm';
import { generateKeyPair, SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LibraryEntryDto, ProfileDto, ShelfSummaryDto } from '@folio/shared';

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

const describeWithDatabase = process.env.DATABASE_URL ? describe : describe.skip;

const isbnSuffix = randomUUID().replace(/\D/g, '').padEnd(10, '0').slice(0, 10);

describeWithDatabase('api integration', () => {
  let app: ReturnType<typeof createApp>;
  let tokenA = '';
  let tokenB = '';
  let profileA: ProfileDto;
  let shelf: ShelfSummaryDto;
  let libraryEntryId = '';

  beforeAll(async () => {
    const pair = await generateKeyPair('RS256');
    setIdTokenVerifierForTests(
      createIdTokenVerifier({ projectId: PROJECT_ID, keys: async () => pair.publicKey }),
    );

    async function sign(uid: string) {
      return new SignJWT({
        email: `${uid}@example.com`,
        email_verified: true,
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
    app = createApp();
  });

  afterAll(async () => {
    await withOwnerTx(async (tx) => {
      await tx.delete(profiles).where(inArray(profiles.authUid, [uidA, uidB]));
      await tx.delete(works).where(sql`${works.title} = ${workTitle}`);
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
});
