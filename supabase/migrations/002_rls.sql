-- 002_rls.sql
-- Strict Row-Level Security (RLS) policies scoped by org_id, role, and user_business_access.

create or replace function public.current_user_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select org_id from public.profiles where id = auth.uid() and is_active = true limit 1;
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true limit 1;
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role = 'super_admin' from public.profiles where id = auth.uid() and is_active = true limit 1), false);
$$;

create or replace function public.has_business_permission(p_business_id uuid, p_perm text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_org uuid;
  v_access record;
begin
  select role, org_id into v_role, v_org
  from public.profiles
  where id = auth.uid() and is_active = true;

  if v_role is null then
    return false;
  end if;

  if v_role = 'super_admin' then
    return exists (select 1 from public.businesses b where b.id = p_business_id and b.org_id = v_org);
  end if;

  select * into v_access
  from public.user_business_access uba
  where uba.user_id = auth.uid()
    and uba.business_id = p_business_id
    and uba.org_id = v_org;

  if not found then
    return false;
  end if;

  if p_perm = 'view' then return v_access.can_view;
  elsif p_perm = 'create' then return v_access.can_create;
  elsif p_perm = 'scan_ai' then return v_access.can_scan_ai;
  elsif p_perm = 'manage_payments' then return v_access.can_manage_payments;
  elsif p_perm = 'view_profit' then return v_access.can_view_profit;
  end if;

  return false;
end;
$$;

-- Enable RLS on all tables
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.user_business_access enable row level security;
alter table public.custom_field_definitions enable row level security;
alter table public.items enable row level security;
alter table public.stock_balances enable row level security;
alter table public.parties enable row level security;
alter table public.payment_schedules enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.stock_movements enable row level security;
alter table public.audit_logs enable row level security;

-- Organizations
create policy org_select on public.organizations
  for select using (id = public.current_user_org_id());
create policy org_update_super on public.organizations
  for update using (id = public.current_user_org_id() and public.is_super_admin());

-- Profiles
create policy profiles_select on public.profiles
  for select using (org_id = public.current_user_org_id());
create policy profiles_manage_super on public.profiles
  for all using (org_id = public.current_user_org_id() and public.is_super_admin())
  with check (org_id = public.current_user_org_id() and public.is_super_admin());

-- Businesses
create policy businesses_select on public.businesses
  for select using (
    org_id = public.current_user_org_id()
    and (public.is_super_admin() or public.has_business_permission(id, 'view'))
  );
create policy businesses_manage_super on public.businesses
  for all using (org_id = public.current_user_org_id() and public.is_super_admin())
  with check (org_id = public.current_user_org_id() and public.is_super_admin());

-- User Business Access
create policy uba_select on public.user_business_access
  for select using (
    org_id = public.current_user_org_id()
    and (public.is_super_admin() or user_id = auth.uid())
  );
create policy uba_manage_super on public.user_business_access
  for all using (org_id = public.current_user_org_id() and public.is_super_admin())
  with check (org_id = public.current_user_org_id() and public.is_super_admin());

-- Custom Field Definitions
create policy cfd_select on public.custom_field_definitions
  for select using (org_id = public.current_user_org_id());
create policy cfd_manage_super on public.custom_field_definitions
  for all using (org_id = public.current_user_org_id() and public.is_super_admin())
  with check (org_id = public.current_user_org_id() and public.is_super_admin());

-- Items
create policy items_select on public.items
  for select using (
    org_id = public.current_user_org_id()
    and (business_id is null or public.is_super_admin() or public.has_business_permission(business_id, 'view'))
  );
create policy items_manage_admin on public.items
  for all using (
    org_id = public.current_user_org_id()
    and (public.is_super_admin() or public.current_user_role() = 'sub_admin')
  )
  with check (
    org_id = public.current_user_org_id()
    and (public.is_super_admin() or public.current_user_role() = 'sub_admin')
  );

-- Stock Balances
create policy stock_balances_select on public.stock_balances
  for select using (
    org_id = public.current_user_org_id()
    and public.has_business_permission(business_id, 'view')
  );

-- Parties
create policy parties_select on public.parties
  for select using (
    org_id = public.current_user_org_id()
    and (business_id is null or public.is_super_admin() or public.has_business_permission(business_id, 'view'))
  );
create policy parties_insert_update on public.parties
  for all using (
    org_id = public.current_user_org_id()
    and (public.is_super_admin() or public.current_user_role() = 'sub_admin' or (business_id is not null and public.has_business_permission(business_id, 'manage_payments')))
  )
  with check (
    org_id = public.current_user_org_id()
  );

-- Payment Schedules
create policy schedules_select on public.payment_schedules
  for select using (
    org_id = public.current_user_org_id()
    and (business_id is null or public.is_super_admin() or public.has_business_permission(business_id, 'view'))
  );
create policy schedules_manage on public.payment_schedules
  for all using (
    org_id = public.current_user_org_id()
    and (public.is_super_admin() or public.current_user_role() = 'sub_admin' or (business_id is not null and public.has_business_permission(business_id, 'manage_payments')))
  )
  with check (org_id = public.current_user_org_id());

-- Ledger Entries (No hard DELETE policy — use reverse RPC instead)
create policy ledger_select on public.ledger_entries
  for select using (
    org_id = public.current_user_org_id()
    and public.has_business_permission(business_id, 'view')
  );
create policy ledger_insert on public.ledger_entries
  for insert with check (
    org_id = public.current_user_org_id()
    and created_by = auth.uid()
    and public.has_business_permission(business_id, 'create')
  );

-- Stock Movements (No hard DELETE policy)
create policy stock_movements_select on public.stock_movements
  for select using (
    org_id = public.current_user_org_id()
    and public.has_business_permission(business_id, 'view')
  );

-- Audit Logs (Read-only for admins; inserted via server/RPC)
create policy audit_logs_select on public.audit_logs
  for select using (
    org_id = public.current_user_org_id()
    and (public.is_super_admin() or public.current_user_role() = 'sub_admin')
  );

-- Supabase Storage bucket for compressed parchi receipts (private bucket)
insert into storage.buckets (id, name, public)
values ('parchi-receipts', 'parchi-receipts', false)
on conflict (id) do nothing;

create policy parchi_storage_select on storage.objects
  for select using (
    bucket_id = 'parchi-receipts'
    and (storage.foldername(name))[1] = public.current_user_org_id()::text
  );

create policy parchi_storage_insert on storage.objects
  for insert with check (
    bucket_id = 'parchi-receipts'
    and (storage.foldername(name))[1] = public.current_user_org_id()::text
  );
