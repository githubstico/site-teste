create table if not exists public.staff_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  role text not null check (role in ('owner', 'staff')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('moto', 'bike', 'motosserra', 'rocadeira')),
  description text not null,
  price numeric(10, 2) not null check (price > 0),
  old_price numeric(10, 2) check (old_price is null or old_price > price),
  stock integer check (stock is null or stock >= 0),
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id text primary key default 'store' check (id = 'store'),
  whatsapp text not null default '',
  shopee text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id)
values ('store')
on conflict (id) do nothing;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.staff_profiles
    where user_id = (select auth.uid())
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.staff_profiles
    where user_id = (select auth.uid())
      and role = 'owner'
  );
$$;

revoke all on function public.is_staff() from public;
revoke all on function public.is_owner() from public;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.is_owner() to authenticated;

alter table public.staff_profiles enable row level security;
alter table public.products enable row level security;
alter table public.store_settings enable row level security;

drop policy if exists "staff read own profile" on public.staff_profiles;
create policy "staff read own profile"
  on public.staff_profiles for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "public and staff read visible products" on public.products;
create policy "public and staff read visible products"
  on public.products for select to anon, authenticated
  using (active or (select public.is_staff()));

drop policy if exists "owner manages products" on public.products;
create policy "owner manages products"
  on public.products for all to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));

drop policy if exists "public read store settings" on public.store_settings;
create policy "public read store settings"
  on public.store_settings for select to anon, authenticated
  using (true);

drop policy if exists "owner manages store settings" on public.store_settings;
create policy "owner manages store settings"
  on public.store_settings for all to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));

grant select on public.staff_profiles to authenticated;
grant select on public.products, public.store_settings to anon, authenticated;
grant insert, update, delete on public.products, public.store_settings to authenticated;
grant usage on schema public to anon, authenticated;
