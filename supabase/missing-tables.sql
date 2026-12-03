-- LOGICS MEDIA: create only tables this app uses that are missing.
-- Run in Supabase: SQL Editor -> New query -> Run.
-- Existing tables are left as they are (IF NOT EXISTS).

create extension if not exists "pgcrypto";

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  business_name text,
  contact_name text,
  email text,
  phone text,
  password_hash text,
  created_at timestamptz default now()
);

create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  business_name text,
  wifi_name text,
  portal_heading text,
  welcome_message text,
  logo_url text,
  primary_color text,
  secondary_color text,
  ssid text,
  help_text text,
  terms text,
  support_phone text,
  look text,
  announcement_message text,
  announcement_days integer default 0,
  announcement_saved_at timestamptz,
  whatsapp_request_number text,
  whatsapp_group_link text,
  updated_at timestamptz default now()
);

create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  duration integer,
  duration_unit text,
  price numeric,
  speed_mbps numeric,
  data_gb numeric,
  devices integer default 1,
  show_on_portal boolean default true,
  trial_limit text,
  created_at timestamptz default now()
);

create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  token text not null,
  profile text,
  package_id uuid,
  price numeric,
  status text,
  mikrotik_id text,
  used_mac text,
  used_ip text,
  used_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.routers (
  id uuid primary key default gen_random_uuid(),
  setup_token text unique,
  portal_url text,
  script text,
  identity text,
  routeros text,
  board text,
  host text,
  port integer,
  fetched_at timestamptz,
  reported_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.devices (
  mac text primary key,
  ip text,
  name text,
  model text,
  hotspot_user text,
  package_name text,
  internet boolean default false,
  reported_at timestamptz
);

create table if not exists public.device_snapshots (
  id uuid primary key default gen_random_uuid(),
  reported_at timestamptz default now(),
  payload jsonb
);

-- Missing on the live project today:
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  package_id uuid,
  package_name text,
  amount numeric not null default 0,
  status text not null default 'pending',
  voucher_id uuid,
  voucher_token text,
  mac text,
  ip text,
  created_at timestamptz default now(),
  confirmed_at timestamptz
);

create index if not exists payments_status_idx on public.payments (status, created_at desc);
create index if not exists payments_phone_idx on public.payments (phone);

alter table public.payments enable row level security;

grant all on public.payments to service_role;
grant select, insert, update on public.payments to authenticated;

create table if not exists public.router_commands (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  mac text not null,
  ip text,
  hotspot_user text,
  done boolean not null default false,
  created_at timestamptz default now()
);

create index if not exists router_commands_pending_idx on public.router_commands (done, created_at);

alter table public.router_commands enable row level security;
grant all on public.router_commands to service_role;

create table if not exists public.blocked_sessions (
  mac text primary key,
  hotspot_user text,
  blocked boolean not null default true,
  created_at timestamptz default now()
);
alter table public.blocked_sessions enable row level security;
grant all on public.blocked_sessions to service_role;

create table if not exists public.allowed_sessions (
  mac text primary key,
  hotspot_user text,
  ip text,
  created_at timestamptz default now()
);
alter table public.allowed_sessions enable row level security;
grant all on public.allowed_sessions to service_role;
