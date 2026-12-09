-- StockLab User Workspace: private watchlists, watchlist items and paper portfolios.
-- All ownership is derived from auth.uid(); client-supplied ownership is not trusted.

create table public.watchlists (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid()
        references auth.users (id) on delete cascade,
    name text not null
        check (char_length(btrim(name)) between 1 and 60),
    is_default boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint watchlists_id_user_id_key unique (id, user_id)
);

create unique index watchlists_one_default_per_user
    on public.watchlists (user_id)
    where is_default;

create index watchlists_user_created_idx
    on public.watchlists (user_id, created_at);

create table public.watchlist_items (
    id uuid primary key default gen_random_uuid(),
    watchlist_id uuid not null,
    user_id uuid not null default auth.uid()
        references auth.users (id) on delete cascade,
    symbol text not null
        check (symbol = upper(symbol) and symbol ~ '^[A-Z0-9&._-]{1,24}$'),
    exchange text not null default 'NSE'
        check (exchange in ('NSE', 'BSE')),
    created_at timestamptz not null default now(),
    constraint watchlist_items_watchlist_owner_fkey
        foreign key (watchlist_id, user_id)
        references public.watchlists (id, user_id)
        on delete cascade,
    constraint watchlist_items_unique_symbol
        unique (watchlist_id, exchange, symbol)
);

create index watchlist_items_user_watchlist_idx
    on public.watchlist_items (user_id, watchlist_id);

create table public.portfolios (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid()
        references auth.users (id) on delete cascade,
    name text not null
        check (char_length(btrim(name)) between 1 and 60),
    currency char(3) not null default 'INR'
        check (currency = 'INR'),
    initial_capital numeric(18,2) not null default 100000.00
        check (initial_capital > 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint portfolios_id_user_id_key unique (id, user_id)
);

create index portfolios_user_created_idx
    on public.portfolios (user_id, created_at);

-- Expose only authenticated access and require an ownership policy on every operation.
alter table public.watchlists enable row level security;
alter table public.watchlist_items enable row level security;
alter table public.portfolios enable row level security;

create policy watchlists_select_own on public.watchlists
    for select to authenticated
    using ((select auth.uid()) = user_id);

create policy watchlists_insert_own on public.watchlists
    for insert to authenticated
    with check ((select auth.uid()) = user_id);

create policy watchlists_update_own on public.watchlists
    for update to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

create policy watchlists_delete_non_default_own on public.watchlists
    for delete to authenticated
    using ((select auth.uid()) = user_id and not is_default);

create policy watchlist_items_select_own on public.watchlist_items
    for select to authenticated
    using ((select auth.uid()) = user_id);

create policy watchlist_items_insert_own on public.watchlist_items
    for insert to authenticated
    with check (
        (select auth.uid()) = user_id
        and exists (
            select 1 from public.watchlists w
            where w.id = watchlist_id and w.user_id = (select auth.uid())
        )
    );

create policy watchlist_items_update_own on public.watchlist_items
    for update to authenticated
    using ((select auth.uid()) = user_id)
    with check (
        (select auth.uid()) = user_id
        and exists (
            select 1 from public.watchlists w
            where w.id = watchlist_id and w.user_id = (select auth.uid())
        )
    );

create policy watchlist_items_delete_own on public.watchlist_items
    for delete to authenticated
    using ((select auth.uid()) = user_id);

create policy portfolios_select_own on public.portfolios
    for select to authenticated
    using ((select auth.uid()) = user_id);

create policy portfolios_insert_own on public.portfolios
    for insert to authenticated
    with check ((select auth.uid()) = user_id);

create policy portfolios_update_own on public.portfolios
    for update to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

create policy portfolios_delete_own on public.portfolios
    for delete to authenticated
    using ((select auth.uid()) = user_id);

-- Keep identity, ownership, default status, currency and starting capital immutable to clients.
revoke all on table public.watchlists, public.watchlist_items, public.portfolios
    from public, anon, authenticated, service_role;

grant usage on schema public to authenticated;
grant select, delete on table public.watchlists to authenticated;
grant insert (name) on table public.watchlists to authenticated;
grant update (name) on table public.watchlists to authenticated;

grant select, delete on table public.watchlist_items to authenticated;
grant insert (watchlist_id, symbol, exchange) on table public.watchlist_items to authenticated;
grant update (watchlist_id, symbol, exchange) on table public.watchlist_items to authenticated;

grant select, delete on table public.portfolios to authenticated;
grant insert (name, initial_capital) on table public.portfolios to authenticated;
grant update (name) on table public.portfolios to authenticated;

create or replace function private.set_workspace_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
    new.updated_at := pg_catalog.now();
    return new;
end;
$function$;

revoke all on function private.set_workspace_updated_at() from public, anon, authenticated;

create trigger watchlists_set_updated_at
    before update on public.watchlists
    for each row execute function private.set_workspace_updated_at();

create trigger portfolios_set_updated_at
    before update on public.portfolios
    for each row execute function private.set_workspace_updated_at();

-- Every new account receives a default watchlist and INR 100,000 paper portfolio.
create or replace function private.create_user_workspace()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
    insert into public.watchlists (user_id, name, is_default)
    values (new.id, 'My Watchlist', true);

    insert into public.portfolios (user_id, name, currency, initial_capital)
    values (new.id, 'My Portfolio', 'INR', 100000.00);

    return new;
end;
$function$;

revoke all on function private.create_user_workspace() from public, anon, authenticated;

create trigger on_auth_user_created_create_workspace
    after insert on auth.users
    for each row execute function private.create_user_workspace();

-- Backfill defaults for accounts that existed before this migration.
insert into public.watchlists (user_id, name, is_default)
select u.id, 'My Watchlist', true
from auth.users u
where not exists (
    select 1 from public.watchlists w
    where w.user_id = u.id and w.is_default
);

insert into public.portfolios (user_id, name, currency, initial_capital)
select u.id, 'My Portfolio', 'INR', 100000.00
from auth.users u
where not exists (
    select 1 from public.portfolios p where p.user_id = u.id
);

