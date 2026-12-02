create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null,
  delivery_address text not null,
  product_key text not null,
  product_name text not null,
  quantity integer not null check (quantity between 1 and 20),
  unit_price integer not null check (unit_price > 0),
  total integer not null check (total = quantity * unit_price),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'cancelled')),
  whatsapp_consent boolean not null default false,
  whatsapp_status text not null default 'not_opted_in'
    check (whatsapp_status in ('pending', 'sent', 'failed', 'not_opted_in')),
  whatsapp_error text,
  email_status text not null default 'pending'
    check (email_status in ('pending', 'sent', 'failed')),
  email_error text,
  status_changed_at timestamptz,
  status_changed_by text
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_created_at_idx on public.orders (status, created_at desc);

alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
grant all on public.orders to service_role;
