-- AL-MUSTAFA Plumbing Operations
-- Run this file once in Supabase SQL Editor. It creates a locked, auditable data model.
create extension if not exists pgcrypto;

do $$ begin
  create type public.app_role as enum ('owner','manager','seller','viewer');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.invoice_status as enum ('draft','finalized','cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.movement_type as enum ('opening','receipt','sale','return');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  role public.app_role not null default 'viewer',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.company_settings (
  id uuid primary key default gen_random_uuid(),
  brand_name text not null default 'AL-MUSTAFA',
  tagline text not null default 'لأعمال السباكة',
  primary_color text not null default '#278eea' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  logo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  unit text not null default 'قطعة',
  sale_price numeric(14,2) not null check (sale_price >= 0),
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  quantity numeric(14,2) not null check (quantity <> 0),
  movement_type public.movement_type not null,
  note text,
  invoice_id uuid,
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  check (
    (movement_type in ('opening','receipt','return') and quantity > 0)
    or (movement_type = 'sale' and quantity < 0)
  )
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,
  customer_name text not null default 'عميل نقدي',
  customer_phone text,
  total numeric(14,2) not null default 0 check (total >= 0),
  status public.invoice_status not null default 'draft',
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  finalized_at timestamptz
);

alter table public.inventory_movements
  drop constraint if exists inventory_movements_invoice_id_fkey;
alter table public.inventory_movements
  add constraint inventory_movements_invoice_id_fkey foreign key (invoice_id) references public.invoices(id);

create table if not exists public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_code text not null,
  product_name text not null,
  unit text not null,
  unit_price numeric(14,2) not null check (unit_price >= 0),
  quantity numeric(14,2) not null check (quantity > 0),
  line_total numeric(14,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

-- Every client operation uses these role checks. The functions are security definer
-- only to avoid exposing other profiles through policy evaluation.
create or replace function public.current_app_role()
returns public.app_role language sql stable security definer set search_path=public as $$
  select role from public.profiles where id = auth.uid() and is_active = true
$$;
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(public.current_app_role() = 'owner', false)
$$;
create or replace function public.can_manage_inventory()
returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(public.current_app_role() in ('owner','manager'), false)
$$;
create or replace function public.can_make_sales()
returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(public.current_app_role() in ('owner','manager','seller'), false)
$$;

-- Product master data is immutable by design. Corrections are a new product,
-- and quantity changes are additional movements, never edits.
create or replace function public.reject_product_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'Product master data is permanent and cannot be changed or deleted';
end; $$;
drop trigger if exists products_are_immutable on public.products;
create trigger products_are_immutable before update or delete on public.products
for each row execute function public.reject_product_mutation();

create or replace function public.reject_movement_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'Inventory movements are audit records and cannot be changed or deleted';
end; $$;
drop trigger if exists movements_are_immutable on public.inventory_movements;
create trigger movements_are_immutable before update or delete on public.inventory_movements
for each row execute function public.reject_movement_mutation();

create or replace function public.prevent_final_invoice_edits()
returns trigger language plpgsql as $$
begin
  if old.status = 'finalized' then
    raise exception 'Finalized invoices cannot be changed';
  end if;
  return new;
end; $$;
drop trigger if exists finalized_invoice_is_locked on public.invoices;
create trigger finalized_invoice_is_locked before update or delete on public.invoices
for each row execute function public.prevent_final_invoice_edits();

create or replace view public.product_catalog
with (security_invoker = true) as
select p.id,p.code,p.name,p.unit,p.sale_price,p.created_at,
       coalesce(sum(m.quantity),0)::numeric(14,2) as stock_on_hand
from public.products p
left join public.inventory_movements m on m.product_id=p.id
group by p.id;

alter table public.profiles enable row level security;
alter table public.company_settings enable row level security;
alter table public.products enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;

drop policy if exists "profile self or owner reads" on public.profiles;
create policy "profile self or owner reads" on public.profiles for select to authenticated
using (id = auth.uid() or public.is_owner());
drop policy if exists "owner updates profiles" on public.profiles;
create policy "owner updates profiles" on public.profiles for update to authenticated
using (public.is_owner()) with check (public.is_owner());

drop policy if exists "all active users read settings" on public.company_settings;
create policy "all active users read settings" on public.company_settings for select to authenticated
using (public.current_app_role() is not null);
drop policy if exists "owner updates settings" on public.company_settings;
create policy "owner updates settings" on public.company_settings for update to authenticated
using (public.is_owner()) with check (public.is_owner());

drop policy if exists "active users read products" on public.products;
create policy "active users read products" on public.products for select to authenticated
using (public.current_app_role() is not null);
drop policy if exists "owner adds permanent products" on public.products;
create policy "owner adds permanent products" on public.products for insert to authenticated
with check (public.is_owner() and created_by = auth.uid());

drop policy if exists "active users read stock movement" on public.inventory_movements;
create policy "active users read stock movement" on public.inventory_movements for select to authenticated
using (public.current_app_role() is not null);
drop policy if exists "inventory managers add receipts" on public.inventory_movements;
create policy "inventory managers add receipts" on public.inventory_movements for insert to authenticated
with check (public.can_manage_inventory() and movement_type in ('opening','receipt','return') and created_by = auth.uid());

drop policy if exists "users read allowed invoices" on public.invoices;
create policy "users read allowed invoices" on public.invoices for select to authenticated
using (public.is_owner() or public.current_app_role() = 'manager' or created_by = auth.uid());
drop policy if exists "sales create their own invoices" on public.invoices;
create policy "sales create their own invoices" on public.invoices for insert to authenticated
with check (public.can_make_sales() and created_by = auth.uid() and status = 'draft');

drop policy if exists "users read allowed invoice lines" on public.invoice_lines;
create policy "users read allowed invoice lines" on public.invoice_lines for select to authenticated
using (exists(select 1 from public.invoices i where i.id=invoice_id and (public.is_owner() or public.current_app_role()='manager' or i.created_by=auth.uid())));
drop policy if exists "sales add lines to their drafts" on public.invoice_lines;
create policy "sales add lines to their drafts" on public.invoice_lines for insert to authenticated
with check (exists(select 1 from public.invoices i where i.id=invoice_id and i.created_by=auth.uid() and i.status='draft' and public.can_make_sales()));

-- Finalization executes server-side: validates stock, creates permanent negative
-- movement records, computes the trusted total, and locks the invoice.
create or replace function public.finalize_invoice(target_invoice uuid)
returns void language plpgsql security definer set search_path=public as $$
declare
  line record;
  available numeric(14,2);
  trusted_total numeric(14,2);
  target public.invoices%rowtype;
begin
  select * into target from public.invoices where id=target_invoice for update;
  if not found then raise exception 'Invoice not found'; end if;
  if target.status <> 'draft' then raise exception 'Only drafts may be finalized'; end if;
  if not (public.is_owner() or public.current_app_role()='manager' or target.created_by=auth.uid()) then raise exception 'Not allowed'; end if;
  if not exists(select 1 from public.invoice_lines where invoice_id=target_invoice) then raise exception 'Invoice has no lines'; end if;
  for line in select product_id,quantity,product_name from public.invoice_lines where invoice_id=target_invoice loop
    select coalesce(sum(quantity),0) into available from public.inventory_movements where product_id=line.product_id;
    if available < line.quantity then raise exception 'Insufficient stock for %', line.product_name; end if;
  end loop;
  select coalesce(sum(line_total),0) into trusted_total from public.invoice_lines where invoice_id=target_invoice;
  for line in select product_id,quantity from public.invoice_lines where invoice_id=target_invoice loop
    insert into public.inventory_movements(product_id,quantity,movement_type,note,invoice_id,created_by)
    values(line.product_id,-line.quantity,'sale','اعتماد فاتورة '||target.invoice_no,target_invoice,auth.uid());
  end loop;
  update public.invoices set total=trusted_total,status='finalized',finalized_at=now() where id=target_invoice;
end; $$;
grant execute on function public.finalize_invoice(uuid) to authenticated;

-- After creating your first Supabase Auth user, replace these values and run once:
-- insert into public.profiles(id,email,display_name,role,is_active)
-- values ('AUTH_USER_UUID','owner@your-domain.com','اسم المالك','owner',true);
-- insert into public.company_settings(brand_name,tagline) values ('AL-MUSTAFA','لأعمال السباكة');
