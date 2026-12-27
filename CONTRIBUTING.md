# Contributing to Folio

Thanks for taking the time to contribute! Folio is a multi-user digital library for readers, built with Expo, a Hono API, and Postgres.

> **`main` is protected.** Every change lands through a pull request. Direct
> pushes, force-pushes and branch deletion are blocked for everyone except the
> maintainer. If you have write access, work on a branch and open a PR — please
> don't merge your own.

## Workflow

1. Start from an up-to-date `main`:

   ```bash
   git fetch origin
   git switch -c feat/short-description origin/main
   ```

2. Make your change and commit it (see [Commit style](#commit-style)).
3. Push the branch and open a PR against `main`:

   ```bash
   git push -u origin feat/short-description
   ```

4. A maintainer reviews and merges.

If you already committed to your local `main`, move the work to a branch:

```bash
git switch -c feat/my-change
git branch -f main origin/main
```

## Local setup

Node.js 20+, pnpm, and either Expo Go or a simulator. You also need Postgres and a Firebase project to exercise the signed-in flows — see [README.md](README.md#setup).

```bash
pnpm install
cp .env.example .env      # fill in Firebase + DATABASE_URL
pnpm db:migrate
pnpm server:dev           # API on :8787, in a second terminal
pnpm start
```

## Checks

Run these before opening a PR:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm dlx expo-doctor
DATABASE_URL=postgres://postgres:folio@localhost:55432/folio pnpm --filter @folio/server test
```

`pnpm test` covers the shared contracts, ISBN helpers, theme palettes, and auth copy. The server suite is separate because it needs a database.

## Commit style

Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`,
`docs:`, `refactor:`, `test:`, `chore:`. Keep the subject imperative and under
~72 characters; put the "why" in the body.

Branch names: `feat/…`, `fix/…`, `docs/…`, `refactor/…`.

## Guidelines

- Keep each PR focused on one change; split unrelated work.
- Don't reformat or rename untouched code — it makes review harder.
- Add or update documentation when behaviour changes.
- **Never commit secrets** (`.env`, API keys, service-account JSON, tokens).
  Use `.env.example` for the variable list and your own local values.
- Match the existing style and structure of the codebase.

### Product rules

- Books are works; editions carry publisher, format, and ISBN. Never put an
  ISBN on a book record.
- Reading status is independent of ownership.
- Library data is per user. Any new table that holds user data needs Row Level
  Security, a policy that fails closed, and a grant to `folio_app` only.
- Privacy defaults to private. Public data is exposed only through an explicit
  `SECURITY DEFINER` function with a field allowlist.
- Shelves are collections, not folders: one book may appear on many shelves.

### UI rules

- Book-first, not dashboard-first. Covers and collections beat statistics.
- Use the theme engine: read colours, typography, spacing, and radii from
  `useTheme()`; never hardcode a hex value in a component.
- Design loading, empty, error, and populated states for anything that loads.
- Check light and dark, and a phone width and a desktop width.

### Data rules

- Change the Drizzle schema first, then `pnpm db:generate`, then `pnpm db:migrate`.
- Add RLS policies and grants in the same change as the table they protect.
- Treat migrations as irreversible: never drop or rewrite a column that holds
  user data without asking.

## Reporting issues

Open an issue with what you expected, what happened, and how to reproduce it.
Include your OS, runtime version, and any relevant logs (redact secrets).

## Questions

Open an issue or start a discussion in the repository — we're happy to help.
