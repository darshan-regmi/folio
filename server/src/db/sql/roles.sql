-- Roles used by the API.
--
--   folio_app    : the API's connection role. Row Level Security applies.
--   folio_public : restricted role used only for public read paths. It has no
--                  table privileges and can only execute curated functions.
--
-- This file is idempotent and runs before the table migrations.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'folio_app') then
    create role folio_app nologin noinherit;
  end if;

  if not exists (select 1 from pg_roles where rolname = 'folio_public') then
    create role folio_public nologin noinherit;
  end if;
end
$$;

grant usage on schema public to folio_app, folio_public;
grant folio_public to folio_app;

-- The API connects with the database owner, which bypasses RLS. Every request
-- therefore runs `SET LOCAL ROLE folio_app` inside a transaction (see
-- db/client.ts), and the owner needs membership to switch to it.
grant folio_app to current_user;
