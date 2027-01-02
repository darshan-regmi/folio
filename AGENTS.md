# AGENTS.md

Instructions for AI agents working on **Folio**. Read top to bottom: product intent first, engineering constraints second, delivery expectations last. If this file and the code disagree, inspect the code, follow it, and update this file.

## Contents

1. **Product Direction** — [Identity](#11-identity) · [Current State](#12-current-state) · [Product Principles](#13-product-principles) · [Design Principles](#14-design-principles) · [Roadmap Priorities](#15-roadmap-priorities)
2. **Engineering Foundation** — [Tech Stack](#21-tech-stack) · [Project Structure](#22-project-structure) · [Code Conventions](#23-code-conventions) · [Security Invariants](#24-security-invariants) · [Commands](#25-commands)
3. **Delivery Standards** — [Working Agreements](#31-working-agreements) · [Quality Requirements](#32-quality-requirements) · [Definition of Done](#33-definition-of-done)

## 1. Product Direction

### 1.1 Identity

**Folio** is a beautiful digital library platform for readers.

The primary experience is personal book collection management and customizable digital bookshelves. Every change should make a reader's library feel more personal, more organized, and more enjoyable to browse.

### 1.2 Current State

- **Foundation milestone shipped.** Authentication, profiles, the library list, shelves, the wishlist, and the theme engine run against a real API and database.
- **Real backend.** Firebase Authentication issues identity tokens; a Hono API on Vercel verifies them; Neon Postgres stores data behind Row Level Security.
- **Not yet built.** ISBN lookup, metadata and cover import, reading-progress entry UI, and public/share screens. The schema and public API endpoints for sharing exist; the screens do not.
- **No invented features.** Do not describe, stub, or ship functionality as if it already works. Label planned work as planned.
- **Auth needs credentials.** Without Firebase values in `.env` the app shows a setup notice instead of a sign-in form. That is intended behaviour, not a bug.

### 1.3 Product Principles

Ordered by domain importance. These are data-model rules, not suggestions.

1. **Books are separate from editions.** A book is the work; an edition is a specific publication (publisher, format, ISBN).
2. **ISBN identifies an edition.** Never store an ISBN on the book (work) record.
3. **Reading status is independent of ownership.** A reader can have read a book they do not own, and own a book they have not read.
4. **Library entries belong to individual users.** Library data is per-user; never share mutable library state between accounts.
5. **Shelves support multiple book associations.** A book can live on several shelves; shelves are not folders.
6. **Users control their privacy.** Default to private. Expose library or reading data publicly only when the user opts in.
7. **Bookshelf customization is a core product feature.** Treat layout, ordering, and visual presentation as first-class data, not cosmetic afterthoughts.

### 1.4 Design Principles

1. **Book-first.** Minimalist, elegant, and book-focused. The books are the interface.
2. **Covers over chrome.** Prioritize book covers and collections over dashboards, statistics, and decoration.
3. **Responsive by default.** Design for web and mobile together; test narrow phones, tablets, and wide desktop widths.
4. **One system.** Use one consistent type scale and spacing system; reuse existing components before adding new ones.
5. **Theme-safe.** Every colour, font, radius, and spacing value comes from the active theme. Never hardcode a hex value in a component.
6. **No admin dashboards.** Avoid dense KPI cards, data tables, and sidebar menus as the primary experience.
7. **Every state designed.** Every screen handles loading, empty, error, and populated states.
8. **Covers handled correctly.** Render covers in portrait aspect ratio without stretching or cropping artwork; show a graceful fallback when no cover exists.

### 1.5 Roadmap Priorities

Build in this order. Do not build lower-priority features on top of unfinished higher-priority primitives.

1. Personal library.
2. Book metadata and ISBN lookup.
3. Custom bookshelves.
4. Reading progress.
5. Wishlist.
6. Profiles and sharing.
7. Discovery and social features.

## 2. Engineering Foundation

### 2.1 Tech Stack

| Area            | Choice                                            |
| --------------- | ------------------------------------------------- |
| Framework       | Expo SDK 58 (`expo@58.0.25`)                      |
| React Native    | 0.88.1                                            |
| React           | 19.3.0                                            |
| Routing         | expo-router 58, typed routes enabled              |
| Language        | TypeScript 6, `strict: true`                      |
| Package manager | pnpm, workspaces (`shared`, `server`)             |
| Client data     | TanStack Query 5                                  |
| Auth            | Firebase Authentication 13 (email + password)     |
| API             | Hono on Vercel (`server/`)                        |
| Database        | Neon Postgres via Drizzle ORM, Row Level Security |
| Tests           | Vitest (root for client/shared, `server/` separate) |
| Platforms       | iOS, Android, web (React Native Web)              |

Reference docs for this exact SDK: <https://docs.expo.dev/versions/v58.0.0/>

### 2.2 Project Structure

```text
app/                    # file-based routes (expo-router)
  _layout.tsx           # root layout: fonts, providers, splash, navigation theme
  (auth)/               # welcome, sign-in, sign-up, forgot-password
  (app)/                # auth-guarded stack: (tabs)/ home, library, search, saved (wishlist), shelves; add; profile; book/[id]
  verify-email.tsx      # shown until the emailed link is opened
  +html.tsx             # web document shell
  +not-found.tsx        # 404 route
components/
  ui/                   # AppText, Button, TextField, BookCover, Screen, …
  theme/                # ThemeProvider, useTheme
  auth/                 # AuthScaffold, FormBanner, FirebaseSetupNotice
  library/ shelves/ profile/ welcome/ nav/
constants/theme/        # 8 palettes (4 themes × light/dark), tokens, contrast tests
features/               # per-feature API hooks: profile, library, shelves
lib/                    # api client + query keys, firebase client, theme preferences
providers/              # AuthProvider
server/                 # @folio/server: Hono app, routes, repos, Drizzle schema
  src/db/sql/           # roles.sql, policies.sql (RLS + public functions)
  api/index.js          # Vercel entry (imports the esbuild bundle of src/)
shared/                 # @folio/shared: enums, contracts, ISBN helpers
assets/                 # icons, splash, fonts, images
```

### 2.3 Code Conventions

**Imports**

- Use the `@/*` alias for app code (`@/components/ui`), not deep relative paths.
- Import workspace packages by name: `@folio/shared`, never a relative path into `shared/`.
- Import expo-router primitives from `expo-router`; import RN primitives from `react-native`.

**Files and exports**

- Route files export a default component; everything else uses named exports.
- Components are PascalCase; hooks are `useThing` in camelCase files.
- Platform splits use `.web.ts` suffixes (`lib/firebase/client.web.ts`).

**Styling**

- Co-locate styles in `StyleSheet.create({...})`; inline styles are only for dynamic values.
- Read design values from `useTheme()`: `theme.colors`, `theme.typography`, `theme.spacing`, `theme.radii`, `theme.layout`.
- Render text through `AppText` and pages through `Screen`/`ScreenHeader` so dark mode and wide layouts keep working.
- Adding a palette means editing `constants/theme/palettes.ts`; `constants/theme/contrast.test.ts` enforces WCAG AA on every pairing, so a new palette must pass.

**Client data**

- All HTTP goes through `lib/api/client.ts` (`apiRequest`). It attaches the Firebase token, retries once on 401 with a refreshed token, and throws `ApiError`.
- Query keys live in `lib/api/keys.ts`; feature hooks live in `features/<feature>/api.ts`.
- Theme preference is device-first: it is saved in AsyncStorage and mirrored to `profiles.theme_id` / `appearance`. A value already stored on the device wins; the account value only seeds a device that has no saved preference.
- Never import Firebase outside `lib/firebase/*` and `providers/AuthProvider.tsx`.

**Server**

- Routes parse input with the Zod contracts in `@folio/shared`; responses use `{ data }` and errors use `{ error: { code, message } }`.
- Every request runs in a transaction that sets the `folio_app` role and `app.user_id`; do not query outside that path.
- New user-owned tables need RLS policies in `server/src/db/sql/policies.sql` and grants to `folio_app` only.

### 2.4 Security Invariants

Break none of these. They are verified by `server/src/app.integration.test.ts`.

1. **Fail closed.** Policies use `nullif(current_setting('app.user_id', true), '')::uuid`, so an unset or empty identity matches nothing.
2. **Owners do not read through the API.** The API connects as the database owner (which bypasses RLS), then `SET LOCAL ROLE folio_app` for each transaction.
3. **Public reads use curated functions.** `folio_public` has no table grants. Public data is served only by `SECURITY DEFINER` functions with explicit field allowlists — never notes, ownership, or reading progress.
4. **Cross-user writes are rejected at the database,** not just in route handlers. Assigning another user's library entry to a shelf must fail.
5. **`share_token` is a capability.** Unlisted shelves are reachable only through it. List endpoints never expose tokens; the owner reads one from `GET /v1/shelves/:id`, and other readers get a 404.
6. **Client secrets are impossible.** Only `EXPO_PUBLIC_*` variables are bundled.

### 2.5 Commands

```sh
# Development
pnpm install                          # install dependencies
pnpm start                            # Expo dev server (Expo Go / simulator / web)
pnpm ios                              # iOS simulator
pnpm android                          # Android emulator or device
pnpm web                              # browser at localhost:8081
pnpm server:dev                       # API at localhost:8787 (reads .env)

# Verification (all must pass)
pnpm typecheck                        # app + shared + generated route types
pnpm lint                             # ESLint
pnpm test                             # unit tests: shared, theme, auth copy
pnpm dlx expo-doctor                       # dependency and config health
DATABASE_URL=postgres://postgres:folio@localhost:55432/folio \
  pnpm --filter @folio/server test    # API + RLS integration suite

# Database
pnpm db:generate                      # regenerate SQL from the Drizzle schema
pnpm db:migrate                       # roles, schema, policies, functions

# Dependencies
pnpm add -w <pkg>@<expo-verified-version>   # add a client dependency
pnpm exec expo install --check              # confirm SDK-compatible versions
```

Rules:

- Pick Expo-verified versions: `pnpm exec expo install --check` first. `pnpm expo install` fails at the workspace root (`ERR_PNPM_ADDING_TO_ROOT`), so add to the root with `pnpm add -w`.
- Do not hand-edit `pnpm-lock.yaml`; let pnpm manage it.
- Do not upgrade or downgrade the Expo SDK, React Native, or React without explicit approval.
- `pnpm test` does not run server tests. They need a live `DATABASE_URL`; run them explicitly.
- Tests exist and are expected to pass. Adding a feature without a test is acceptable only when the behaviour is not reachable without a live Firebase project; say so in the report.

## 3. Delivery Standards

### 3.1 Working Agreements

1. **Inspect before modifying.** Read the surrounding code and match its patterns.
2. **Prefer existing architecture** over rewrites and new dependencies.
3. **Keep changes focused and incremental.** One concern per change; no drive-by refactors.
4. **Write maintainable, reusable code.** Extract on the second use, not in advance.
5. **Never introduce fake functionality.** No mock success paths, no dead buttons, no invented APIs.
6. **Be explicit about uncertainty.** If a requirement is ambiguous, ask instead of guessing at data-model decisions.

### 3.2 Quality Requirements

- Test important functionality, and state what was actually verified.
- Validate database relationships: books ↔ editions ↔ library entries ↔ shelves.
- Enforce authorization on the server and in the database for every user-scoped read and write.
- Handle loading and error states in the UI, not just the happy path.
- Avoid regressions: run the verification commands and load the affected route on web and native.
- Preserve existing user data. Treat schema changes and data migrations as irreversible until proven otherwise; ask before deletions.
- Never expose secrets or API credentials. Only `EXPO_PUBLIC_*` values reach the client, and only non-secret values belong there.

### 3.3 Definition of Done

A change is complete only when all of the following are true:

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `expo-doctor` pass; server tests pass when the change touches the API, schema, or policies.
- The changed route runs on web and at least one native platform, or the report names the external blocker (for example, missing Firebase credentials).
- Light and dark mode both look correct, and layouts hold at phone and desktop widths.
- Loading, empty, and error states exist wherever data is involved.
- No secrets, no invented behavior, and no unrelated files changed.
- The change respects the product principles, especially book/edition separation and per-user privacy.
