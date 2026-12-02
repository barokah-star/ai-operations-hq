-- BarokahOS MVP: initial Supabase schema
-- Apply in Supabase SQL Editor after creating the project.
-- Do not put a service-role key in the browser or in this repository.

create extension if not exists pgcrypto;

create type public.app_role as enum ('owner', 'staff');
create type public.record_type as enum ('income', 'expense');
create type public.payment_method as enum ('cash', 'qris', 'other');

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role public.app_role not null default 'staff',
  branch_id uuid references public.branches(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint profile_branch_role check (
    (role = 'owner' and branch_id is null) or
    (role = 'staff' and branch_id is not null)
  )
);

create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id),
  display_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id),
  name text not null,
  price_idr integer not null check (price_idr >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id),
  occurred_at timestamptz not null default now(),
  record_type public.record_type not null,
  category text not null,
  service_id uuid references public.services(id),
  amount_idr integer not null check (amount_idr > 0),
  payment_method public.payment_method not null default 'cash',
  barber_id uuid references public.barbers(id),
  note text,
  created_by uuid not null references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references auth.users(id),
  constraint income_service_or_category check (
    record_type <> 'income' or category <> ''
  )
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  transaction_id uuid not null references public.transactions(id),
  branch_id uuid not null references public.branches(id),
  action text not null check (action in ('created','updated','voided')),
  changed_by uuid not null references auth.users(id),
  changed_at timestamptz not null default now(),
  before_data jsonb,
  after_data jsonb
);

create index transactions_branch_time_idx
  on public.transactions (branch_id, occurred_at desc);
create index transactions_created_by_idx
  on public.transactions (created_by);
create index audit_log_transaction_idx
  on public.audit_log (transaction_id, changed_at desc);

-- SECURITY DEFINER helpers avoid recursive profile-table RLS checks.
create or replace function public.current_role()
returns public.app_role
language sql stable security definer
set search_path = public
as $$
  select role from public.profiles
  where user_id = auth.uid() and is_active = true
  limit 1;
$$;

create or replace function public.current_branch_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select branch_id from public.profiles
  where user_id = auth.uid() and is_active = true
  limit 1;
$$;

create or replace function public.can_access_branch(target_branch uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.current_role() = 'owner'
      or (public.current_role() = 'staff'
          and public.current_branch_id() = target_branch);
$$;

grant usage on schema public to authenticated;
grant execute on function public.current_role() to authenticated;
grant execute on function public.current_branch_id() to authenticated;
grant execute on function public.can_access_branch(uuid) to authenticated;

alter table public.branches enable row level security;
alter table public.profiles enable row level security;
alter table public.barbers enable row level security;
alter table public.services enable row level security;
alter table public.transactions enable row level security;
alter table public.audit_log enable row level security;

create policy "branch users read own scope" on public.branches
for select to authenticated
using (public.can_access_branch(id));

create policy "owner manages branches" on public.branches
for all to authenticated
using (public.current_role() = 'owner')
with check (public.current_role() = 'owner');

create policy "users read own profile or owner reads all" on public.profiles
for select to authenticated
using (user_id = auth.uid() or public.current_role() = 'owner');

create policy "owner manages profiles" on public.profiles
for all to authenticated
using (public.current_role() = 'owner')
with check (public.current_role() = 'owner');

create policy "branch scope barbers" on public.barbers
for select to authenticated
using (public.can_access_branch(branch_id));
create policy "owner manages barbers" on public.barbers
for all to authenticated
using (public.current_role() = 'owner')
with check (public.current_role() = 'owner');

create policy "branch scope services" on public.services
for select to authenticated
using (public.can_access_branch(branch_id));
create policy "owner manages services" on public.services
for all to authenticated
using (public.current_role() = 'owner')
with check (public.current_role() = 'owner');

create policy "branch scope transactions read" on public.transactions
for select to authenticated
using (public.can_access_branch(branch_id));
create policy "staff creates records in own branch" on public.transactions
for insert to authenticated
with check (
  public.can_access_branch(branch_id)
  and created_by = auth.uid()
  and voided_at is null
);
create policy "staff updates own branch records" on public.transactions
for update to authenticated
using (public.can_access_branch(branch_id))
with check (
  public.can_access_branch(branch_id)
  and (public.current_role() = 'owner' or updated_by = auth.uid())
);
create policy "owner deletes transactions" on public.transactions
for delete to authenticated
using (public.current_role() = 'owner');

create policy "branch scope audit read" on public.audit_log
for select to authenticated
using (public.can_access_branch(branch_id));
create policy "authenticated audit insert in branch" on public.audit_log
for insert to authenticated
with check (
  public.can_access_branch(branch_id)
  and changed_by = auth.uid()
);

-- Note: audit rows should be written by the trusted app/server workflow.
-- Staff UI should use voiding/correction flows, not hard-delete transactions.
-- This initial migration deliberately contains no real branch/user data.
