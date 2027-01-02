-- Row Level Security, table privileges, and curated public read functions.
--
-- This file is idempotent: it is re-applied after every deploy.
--
-- Security model:
--   * The API is the only database client. Clients never hold a connection string.
--   * `folio_app` owns no tables; RLS applies to it. Identity is passed per
--     transaction as `app.user_id` (see db/client.ts#withUserTx) and every
--     user-scoped policy fails closed when it is unset.
--   * `folio_public` has no table privileges at all. Public routes switch to it
--     and may only call the functions at the bottom of this file, which return
--     an explicit field allowlist.

/* ------------------------------------------------------------------ */
/* Privileges                                                          */
/* ------------------------------------------------------------------ */

revoke all on all tables in schema public from public;
revoke all on all tables in schema public from folio_public;

grant select, insert, update, delete on all tables in schema public to folio_app;
grant usage, select on all sequences in schema public to folio_app;

alter default privileges in schema public
  grant select, insert, update, delete on tables to folio_app;
alter default privileges in schema public
  grant usage, select on sequences to folio_app;

/* ------------------------------------------------------------------ */
/* User-owned tables                                                   */
/* ------------------------------------------------------------------ */

alter table profiles enable row level security;

drop policy if exists profiles_owner on profiles;
create policy profiles_owner on profiles
  for all to folio_app
  using (id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (id = nullif(current_setting('app.user_id', true), '')::uuid);

alter table library_entries enable row level security;

drop policy if exists library_entries_owner on library_entries;
create policy library_entries_owner on library_entries
  for all to folio_app
  using (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

alter table shelves enable row level security;

drop policy if exists shelves_owner on shelves;
create policy shelves_owner on shelves
  for all to folio_app
  using (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

alter table shelf_entries enable row level security;

drop policy if exists shelf_entries_owner on shelf_entries;
create policy shelf_entries_owner on shelf_entries
  for all to folio_app
  using (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

/* ------------------------------------------------------------------ */
/* Shared catalog tables                                               */
/* ------------------------------------------------------------------ */
-- The catalog is shared across readers. The API is the only writer; these
-- policies exist so a future direct database misuse cannot silently read or
-- write catalog rows without an explicit policy.

alter table authors enable row level security;
alter table works enable row level security;
alter table work_authors enable row level security;
alter table editions enable row level security;
alter table work_external_ids enable row level security;
alter table edition_external_ids enable row level security;
alter table subjects enable row level security;
alter table work_subjects enable row level security;
alter table metadata_cache enable row level security;

drop policy if exists authors_app on authors;
create policy authors_app on authors for all to folio_app using (true) with check (true);

drop policy if exists works_app on works;
create policy works_app on works for all to folio_app using (true) with check (true);

drop policy if exists work_authors_app on work_authors;
create policy work_authors_app on work_authors for all to folio_app using (true) with check (true);

drop policy if exists editions_app on editions;
create policy editions_app on editions for all to folio_app using (true) with check (true);

drop policy if exists work_external_ids_app on work_external_ids;
create policy work_external_ids_app on work_external_ids
  for all to folio_app using (true) with check (true);

drop policy if exists edition_external_ids_app on edition_external_ids;
create policy edition_external_ids_app on edition_external_ids
  for all to folio_app using (true) with check (true);

drop policy if exists subjects_app on subjects;
create policy subjects_app on subjects for all to folio_app using (true) with check (true);

drop policy if exists work_subjects_app on work_subjects;
create policy work_subjects_app on work_subjects
  for all to folio_app using (true) with check (true);

drop policy if exists metadata_cache_app on metadata_cache;
create policy metadata_cache_app on metadata_cache
  for all to folio_app using (true) with check (true);

/* ------------------------------------------------------------------ */
/* Identity resolution                                                 */
/* ------------------------------------------------------------------ */

-- Resolves a verified Firebase UID to a profile, creating one on first sign-in.
-- SECURITY DEFINER is required because the caller does not know its profile id
-- yet, so no `app.user_id` is available for RLS.
create or replace function public.resolve_profile(p_auth_uid text)
returns public.profiles
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_profile public.profiles;
  v_attempt integer := 0;
begin
  if p_auth_uid is null or length(btrim(p_auth_uid)) = 0 then
    raise exception 'auth uid is required';
  end if;

  select * into v_profile from public.profiles where auth_uid = p_auth_uid;
  if found then
    return v_profile;
  end if;

  loop
    v_attempt := v_attempt + 1;
    begin
      insert into public.profiles (auth_uid, username)
      values (
        p_auth_uid,
        'reader_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)
      )
      returning * into v_profile;
      return v_profile;
    exception when unique_violation then
      -- Another request created the profile first, or the generated username
      -- collided. Prefer the existing profile for this auth uid.
      select * into v_profile from public.profiles where auth_uid = p_auth_uid;
      if found then
        return v_profile;
      end if;
      if v_attempt >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

revoke all on function public.resolve_profile(text) from public;
grant execute on function public.resolve_profile(text) to folio_app;

create or replace function public.username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select not exists (select 1 from public.profiles where username = p_username);
$$;

revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to folio_public;

/* ------------------------------------------------------------------ */
/* Public read functions (explicit field allowlist)                    */
/* ------------------------------------------------------------------ */
-- These never expose notes, ownership, reading status, progress, ratings,
-- email, auth_uid, or private shelf membership.

create or replace function public.get_public_profile(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select jsonb_build_object(
    'username', p.username,
    'displayName', p.display_name,
    'bio', p.bio,
    'bookCount', coalesce((
      select count(distinct le.work_id)
      from public.shelves s
      join public.shelf_entries se on se.shelf_id = s.id
      join public.library_entries le on le.id = se.library_entry_id
      where s.user_id = p.id and s.visibility = 'public'
    ), 0),
    'shelves', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', s.name,
        'slug', s.slug,
        'description', s.description,
        'entryCount', (
          select count(*) from public.shelf_entries se2 where se2.shelf_id = s.id
        ),
        'coverUrls', coalesce((
          select jsonb_agg(c.cover)
          from (
            select coalesce(e.cover_url, w.cover_url) as cover
            from public.shelf_entries se3
            join public.library_entries le3 on le3.id = se3.library_entry_id
            join public.works w on w.id = le3.work_id
            left join public.editions e on e.id = le3.edition_id
            where se3.shelf_id = s.id
              and coalesce(e.cover_url, w.cover_url) is not null
            order by se3.position, se3.added_at
            limit 4
          ) c
        ), '[]'::jsonb)
      ) order by s.position, s.created_at)
      from public.shelves s
      where s.user_id = p.id and s.visibility = 'public'
    ), '[]'::jsonb)
  )
  from public.profiles p
  where p.username = lower(btrim(p_username))
    and p.visibility = 'public';
$$;

create or replace function public.get_public_shelf(p_username text, p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select jsonb_build_object(
    'username', p.username,
    'displayName', p.display_name,
    'name', s.name,
    'description', s.description,
    'visibility', s.visibility,
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'workId', le.work_id,
        'title', w.title,
        'authorName', (
          select a.name
          from public.work_authors wa
          join public.authors a on a.id = wa.author_id
          where wa.work_id = w.id and wa.role = 'author'
          order by wa.position
          limit 1
        ),
        'coverUrl', coalesce(e.cover_url, w.cover_url),
        'position', se.position
      ) order by se.position, se.added_at)
      from public.shelf_entries se
      join public.library_entries le on le.id = se.library_entry_id
      join public.works w on w.id = le.work_id
      left join public.editions e on e.id = le.edition_id
      where se.shelf_id = s.id
    ), '[]'::jsonb)
  )
  from public.profiles p
  join public.shelves s on s.user_id = p.id
  where p.username = lower(btrim(p_username))
    and p.visibility = 'public'
    and s.slug = lower(btrim(p_slug))
    and s.visibility = 'public';
$$;

-- Unlisted shelves are capability links: possession of the random share token
-- is the authorization. They are never listed on a profile. Profile visibility
-- is intentionally not required, otherwise unlisted shelves would be useless
-- for readers whose profile stays private.
create or replace function public.get_public_shelf_by_token(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select jsonb_build_object(
    'username', p.username,
    'displayName', p.display_name,
    'name', s.name,
    'description', s.description,
    'visibility', s.visibility,
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'workId', le.work_id,
        'title', w.title,
        'authorName', (
          select a.name
          from public.work_authors wa
          join public.authors a on a.id = wa.author_id
          where wa.work_id = w.id and wa.role = 'author'
          order by wa.position
          limit 1
        ),
        'coverUrl', coalesce(e.cover_url, w.cover_url),
        'position', se.position
      ) order by se.position, se.added_at)
      from public.shelf_entries se
      join public.library_entries le on le.id = se.library_entry_id
      join public.works w on w.id = le.work_id
      left join public.editions e on e.id = le.edition_id
      where se.shelf_id = s.id
    ), '[]'::jsonb)
  )
  from public.shelves s
  join public.profiles p on p.id = s.user_id
  where s.share_token = p_token
    and s.visibility in ('public', 'unlisted');
$$;

revoke all on function public.get_public_profile(text) from public;
revoke all on function public.get_public_shelf(text, text) from public;
revoke all on function public.get_public_shelf_by_token(uuid) from public;

grant execute on function public.get_public_profile(text) to folio_public;
grant execute on function public.get_public_shelf(text, text) to folio_public;
grant execute on function public.get_public_shelf_by_token(uuid) to folio_public;
