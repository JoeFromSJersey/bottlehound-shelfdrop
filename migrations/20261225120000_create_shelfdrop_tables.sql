-- ShelfDrop core schema (Amplify Gen 3 Postgres + RLS)

create table public.stores (
  id            uuid primary key default gen_random_uuid(),
  owner_id      text not null default auth.uid()
                references auth."user"(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 120),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  city          text not null default '',
  state         text not null default '',
  address       text not null default '',
  hours         text not null default '',
  accent_color  text not null default '#D98A2B',
  webhook_url   text,
  webhook_secret text,
  is_demo       boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.drops (
  id             uuid primary key default gen_random_uuid(),
  store_id       uuid not null references public.stores(id) on delete cascade,
  bottle_name    text not null,
  distillery     text not null default '',
  style          text not null default '',
  proof          text not null default '',
  age_statement  text not null default '',
  price_cents    integer not null default 0 check (price_cents >= 0),
  status         text not null default 'in_stock'
                 check (status in ('in_stock', 'low_stock', 'sold_out')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.webhook_deliveries (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references public.stores(id) on delete cascade,
  event         text not null,
  payload       jsonb not null default '{}',
  success       boolean not null default false,
  status_code   integer,
  response_body text not null default '',
  created_at    timestamptz not null default now()
);

create index stores_owner_idx on public.stores (owner_id);
create index stores_slug_idx on public.stores (slug);
create index drops_store_idx on public.drops (store_id);
create index webhook_deliveries_store_idx on public.webhook_deliveries (store_id);

alter table public.stores enable row level security;
alter table public.drops enable row level security;
alter table public.webhook_deliveries enable row level security;

-- Owners manage their stores; public read via service_role API routes for shelf pages
create policy "stores_select_own" on public.stores for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "stores_insert_own" on public.stores for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "stores_update_own" on public.stores for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "stores_delete_own" on public.stores for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy "drops_select_via_store" on public.drops for select to authenticated
  using (exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_id = (select auth.uid())
  ));
create policy "drops_insert_via_store" on public.drops for insert to authenticated
  with check (exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_id = (select auth.uid())
  ));
create policy "drops_update_via_store" on public.drops for update to authenticated
  using (exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_id = (select auth.uid())
  ));
create policy "drops_delete_via_store" on public.drops for delete to authenticated
  using (exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_id = (select auth.uid())
  ));

create policy "webhook_deliveries_select_via_store" on public.webhook_deliveries for select to authenticated
  using (exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_id = (select auth.uid())
  ));
create policy "webhook_deliveries_insert_via_store" on public.webhook_deliveries for insert to authenticated
  with check (exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_id = (select auth.uid())
  ));

grant select, insert, update, delete on public.stores to authenticated;
grant select, insert, update, delete on public.drops to authenticated;
grant select, insert on public.webhook_deliveries to authenticated;