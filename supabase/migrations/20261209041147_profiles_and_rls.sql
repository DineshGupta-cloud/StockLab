-- StockLab: private user profiles and least-privilege access.
-- Roles are assigned by trusted database administrators only.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    display_name text not null
        check (char_length(display_name) between 1 and 80),
    role text not null default 'USER'
        check (role in ('USER', 'ADMIN')),
    created_at timestamptz not null default pg_catalog.now(),
    updated_at timestamptz not null default pg_catalog.now()
);

comment on table public.profiles is
    'Private StockLab user profile. Role changes are administrator-controlled.';
comment on column public.profiles.role is
    'Authorization role; clients cannot insert or update this column.';

alter table public.profiles enable row level security;

create policy "profiles_select_own"
    on public.profiles
    for select
    to authenticated
    using ((select auth.uid()) = id);

create policy "profiles_update_own"
    on public.profiles
    for update
    to authenticated
    using ((select auth.uid()) = id)
    with check ((select auth.uid()) = id);

-- The Data API requires explicit grants. Users can read their own
-- profile and update only the display_name column.
revoke all on table public.profiles from public, anon, authenticated, service_role;
grant usage on schema public to authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

create or replace function private.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
    new.updated_at := pg_catalog.now();
    return new;
end;
$function$;

revoke all on function private.set_profile_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at
    before update on public.profiles
    for each row
    execute function private.set_profile_updated_at();

-- Create profiles on signup. User metadata is used only as display
-- text; it never determines the authorization role.
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
    requested_name text;
begin
    requested_name :=
        pg_catalog.left(
            pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'),
            80
        );

    if requested_name is null or requested_name = '' then
        requested_name :=
            pg_catalog.left(
                pg_catalog.split_part(pg_catalog.coalesce(new.email, ''), '@', 1),
                80
            );
    end if;

    insert into public.profiles (id, display_name)
    values (
        new.id,
        pg_catalog.coalesce(nullif(requested_name, ''), 'StockLab user')
    );

    return new;
end;
$function$;

revoke all on function private.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created_create_profile
    after insert on auth.users
    for each row
    execute function private.handle_new_auth_user();
