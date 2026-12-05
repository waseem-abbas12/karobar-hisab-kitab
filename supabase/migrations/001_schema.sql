-- 001_schema.sql
-- Universal Multi-Business Operations, Ledger, Camera AI & WhatsApp Automation App
-- Run in Supabase SQL Editor.

create extension if not exists "pgcrypto";

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  default_language text not null default 'rom_ur' check (default_language in ('rom_ur', 'ur', 'en')),
  currency_symbol text not null default 'Rs.',
  whatsapp_target_phone text,
  daily_report_time text not null default '21:30',
  morning_alert_time text not null default '08:30',
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null,
  phone text,
  role text not null default 'staff' check (role in ('super_admin', 'sub_admin', 'staff')),
  preferred_language text check (preferred_language in ('rom_ur', 'ur', 'en')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  code text not null,
  name_rom_ur text not null,
  name_ur text,
  name_en text,
  module_type text not null default 'custom', -- 'chakki' | 'godam' | 'merch' | 'dukaan' | 'custom'
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists public.user_business_access (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  can_view boolean not null default true,
  can_create boolean not null default true,
  can_scan_ai boolean not null default true,
  can_manage_payments boolean not null default false,
  can_view_profit boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, business_id)
);

create table if not exists public.custom_field_definitions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  applies_to text not null default 'all', -- 'all' | 'transaction' | 'inventory' | 'party'
  field_key text not null,
  label_rom_ur text not null,
  label_ur text,
  label_en text,
  field_type text not null default 'text' check (field_type in ('text', 'number', 'select', 'date', 'boolean')),
  options_json jsonb default '[]'::jsonb,
  is_required boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  name_rom_ur text not null,
  name_ur text,
  name_en text,
  default_unit text not null default 'kg',
  cost_price numeric(14,2) not null default 0,
  sale_price numeric(14,2) not null default 0,
  low_stock_threshold numeric(14,3) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_balances (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  quantity numeric(14,3) not null default 0,
  updated_at timestamptz not null default now(),
  unique (business_id, item_id)
);

create table if not exists public.parties (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  name text not null,
  phone text,
  party_type text not null default 'both' check (party_type in ('customer', 'supplier', 'both')),
  current_balance numeric(14,2) not null default 0, -- + = lena hai, - = dena hai
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_schedules (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  party_id uuid not null references public.parties(id) on delete cascade,
  direction text not null default 'receivable' check (direction in ('receivable', 'payable')),
  expected_amount numeric(14,2) not null,
  remaining_amount numeric(14,2) not null,
  schedule_type text not null default 'weekly' check (schedule_type in ('weekly', 'one_time')),
  weekday text check (weekday in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')),
  due_date date,
  status text not null default 'pending' check (status in ('pending', 'partial', 'paid', 'overdue')),
  last_reminded_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  party_id uuid references public.parties(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  entry_type text not null check (entry_type in (
    'sale', 'purchase', 'expense',
    'khata_receive', 'khata_give',
    'stock_in', 'stock_out', 'adjustment'
  )),
  amount numeric(14,2) not null default 0,
  profit_impact numeric(14,2) not null default 0,
  payment_method text not null default 'cash' check (payment_method in ('cash', 'bank', 'wallet', 'udhaar', 'none')),
  reason_note text,
  source_type text not null default 'manual' check (source_type in ('manual', 'camera_ai', 'system')),
  receipt_image_url text,
  custom_fields jsonb not null default '{}'::jsonb,
  is_reversed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  ledger_entry_id uuid references public.ledger_entries(id) on delete set null,
  business_id uuid not null references public.businesses(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  quantity_delta numeric(14,3) not null,
  unit text not null default 'kg',
  unit_rate numeric(14,2) not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  action text not null, -- 'create', 'update', 'archive', 'reverse', 'whatsapp_sent', 'ai_scan'
  entity_type text not null,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

-- Indexes for fast free-tier query performance
create index if not exists idx_profiles_org on public.profiles(org_id);
create index if not exists idx_businesses_org_active on public.businesses(org_id, is_active, sort_order);
create index if not exists idx_uba_user_biz on public.user_business_access(user_id, business_id);
create index if not exists idx_items_org_biz on public.items(org_id, business_id, is_active);
create index if not exists idx_stock_balances_org_biz on public.stock_balances(org_id, business_id);
create index if not exists idx_parties_org_biz on public.parties(org_id, business_id, is_active);
create index if not exists idx_schedules_org_status on public.payment_schedules(org_id, status, due_date, weekday);
create index if not exists idx_ledger_org_biz_created on public.ledger_entries(org_id, business_id, created_at desc);
create index if not exists idx_stock_movements_entry on public.stock_movements(ledger_entry_id);
create index if not exists idx_audit_logs_org_created on public.audit_logs(org_id, created_at desc);
