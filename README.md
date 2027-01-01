# Folio

A digital library for readers: your books, your shelves, your way.

Folio is a book-first reading platform built with Expo. It pairs a calmer, more personal library than a spreadsheet with real multi-user data: books are separated from editions, reading status is independent of ownership, and every shelf carries its own privacy.

> **Status:** foundation milestone. Authentication, profiles, the library, shelves, and the four-theme design system are implemented against a real API and database. ISBN lookup, cover search, reading progress UI, and public profile pages are planned and are labelled as such wherever they appear.

---

## What works today

| Area | State |
| --- | --- |
| Email + password sign-in, sign-up, password reset | Working (Firebase Authentication) |
| Profile: display name, username, bio, profile visibility, default shelf visibility | Working |
| Library list with reading-status filters and pagination | Working |
| Shelves: create, list, per-shelf visibility (private / unlisted / public) | Working |
| Wishlist | Working, derived from `ownership_status = 'wanted'` |
| Four themes (Paper, Midnight, Editorial, Botanical), each with light and dark palettes | Working, synced to the profile |
| ISBN lookup, metadata and cover import | Planned |
| Reading progress entry UI, public profile and share pages | Data and API exist; screens planned |

Every screen handles loading, empty, and error states. There is no mock data anywhere: an empty library is empty because the account is new.

---

## Architecture

```
Expo app (iOS, Android, web)
  ├── Firebase Authentication        email + password, ID tokens only
  └── Hono API (Vercel)
        ├── verifies Firebase ID tokens
        └── Neon Postgres
              ├── Row Level Security on every user-owned table
              └── SECURITY DEFINER functions for public reads
```

The client never talks to Postgres. The API never trusts a user id from the client: every request carries a Firebase ID token, the API verifies it, and the database is told who is asking for the duration of one transaction.

### Data model

Books are works; a work has many editions (publisher, format, ISBN). ISBNs only ever live on editions.

```
profiles ─┬─ library_entries ── editions ── works ── authors
          ├─ shelves ── shelf_entries ── library_entries
          └─ work_external_ids / edition_external_ids / metadata_cache
```

- `library_entries` is per user and per work; reading status and ownership status are separate columns, so "read but don't own" and "own but haven't read" are both representable.
- `shelf_entries` joins a shelf to a library entry, so one book can sit on many shelves without duplicating the book.
- `shelves.visibility` is `private`, `unlisted`, or `public`. Unlisted shelves are reachable only through a random `share_token`.
- `profiles.id` is a surrogate UUID; `profiles.auth_uid` holds the Firebase UID, so the identity provider can change without rewriting the library.

---

## Repository layout

```text
app/                     Expo Router routes
  _layout.tsx            providers: fonts, theme, auth, query client
  (auth)/                sign-in, sign-up, forgot-password
  (app)/                 library, shelves, wishlist, profile (guarded)
  +html.tsx              web document shell
  +not-found.tsx
components/              shared UI (ui/, theme/, auth/, library/, shelves/, profile/)
constants/theme/         palettes, tokens, contrast checks
features/                per-feature API hooks (profile, library, shelves)
lib/                     api client, firebase client, theme preferences
providers/               AuthProvider
server/                  Hono API (workspace package @folio/server)
  src/db/                Drizzle schema, roles + RLS policies, migrations
  src/routes/            me, library, shelves, public, health
  api/index.js           Vercel entry point
shared/                  shared enums, contracts, ISBN helpers (workspace package)
```

---

## Prerequisites

- Node.js 20+
- pnpm 9+
- A Postgres 15+ database (local Docker container or Neon)
- A Firebase project (for authentication)

---

## Setup

### 1. Install

```bash
pnpm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Then fill in:

| Variable | Where it comes from |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_*` | Firebase console → Project settings → Your apps → Web app config |
| `FIREBASE_PROJECT_ID` | The same project id; the API uses it to verify ID tokens |
| `DATABASE_URL` | Your local container or the pooled Neon connection string |
| `ALLOWED_ORIGINS` | Browser origins allowed to call the API (comma separated) |
| `EXPO_PUBLIC_API_URL` | The API origin. Omit in development to derive it from the Expo host |

Only `EXPO_PUBLIC_*` values are bundled into the app. The database URL and any API key belong on the server only.

Enable **Email/Password** under Firebase → Authentication → Sign-in method.

### 3. Create the database

Any Postgres works. Locally:

```bash
docker run --name folio-postgres \
  -e POSTGRES_PASSWORD=folio \
  -e POSTGRES_DB=folio \
  -p 55432:5432 \
  -d postgres:17
```

Then apply roles, tables, and policies:

```bash
pnpm db:migrate
```

The migration runner creates two non-login roles (`folio_app`, `folio_public`), applies the Drizzle schema, and installs Row Level Security policies and public read functions. It reads `DATABASE_URL` from `.env`.

### 4. Run

```bash
pnpm server:dev   # API on http://localhost:8787
pnpm start        # Expo dev server (Expo Go, simulator, or web)
```

On a physical device the app derives the API host from the Expo host, so a phone on the same Wi-Fi reaches your laptop. Set `EXPO_PUBLIC_API_URL` explicitly for any build.

---

## Commands

```bash
# App
pnpm start            # Expo dev server
pnpm ios              # iOS simulator
pnpm android          # Android emulator or device
pnpm web              # browser

# Verification
pnpm typecheck        # tsc --noEmit (app, shared, generated route types)
pnpm lint             # ESLint
pnpm test             # unit tests (shared + client)
npx expo-doctor       # dependency and config health

# API and database
pnpm server:dev       # API with reload
pnpm --filter @folio/server typecheck
pnpm --filter @folio/server test        # needs DATABASE_URL
pnpm db:generate      # regenerate SQL after editing the Drizzle schema
pnpm db:migrate       # apply roles, schema, policies, functions
```

The server test suite includes an integration suite that signs its own JWTs and asserts isolation between two users, cross-user shelf manipulation rejection, and that the public functions never leak private fields. It needs `DATABASE_URL`:

```bash
DATABASE_URL=postgres://postgres:folio@localhost:55432/folio pnpm --filter @folio/server test
```

---

## Security model

- **Deny by default.** Every user-owned table has Row Level Security enabled and no policy that matches an empty identity.
- **Identity is never taken from the request body.** The API verifies the Firebase ID token, then runs each request in a transaction that switches to the restricted `folio_app` role with the caller's profile id in `app.user_id`.
- **Public reads go through deliberate functions.** `folio_public` has no table grants; it can only execute `SECURITY DEFINER` functions that return an explicit field allowlist (title, author, cover, position). Notes, ownership, and reading progress are never exposed.
- **Privacy is opt-in.** Profiles and shelves are private until the reader chooses otherwise. Unlisted shelves require the share token.
- **Secrets never reach the client.** The client bundle only contains `EXPO_PUBLIC_*` values.

---

## Deployment

- **API:** deploy `server/` to Vercel. `server/api/index.js` is the function entry point (it loads the bundle of `src/vercel.ts`); set `DATABASE_URL`, `FIREBASE_PROJECT_ID`, and `ALLOWED_ORIGINS` in the project environment.
- **Web app:** `npx expo export --platform web` produces a static build in `dist/`. Serve it from any static host, with clean URLs mapped to `.html` files.

---

## Roadmap

1. Personal library (current milestone)
2. Book metadata and ISBN lookup
3. Custom bookshelves
4. Reading progress
5. Wishlist
6. Profiles and sharing
7. Discovery and social features

---

## License

MIT — see [LICENSE](LICENSE).
