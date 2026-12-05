-- 003_functions.sql
-- Atomic ledger commit & reversal RPCs protecting accounting & stock integrity.

create or replace function public.commit_ledger_entry(
  p_org_id uuid,
  p_business_id uuid,
  p_party_id uuid,
  p_schedule_id uuid,
  p_created_by uuid,
  p_entry_type text,
  p_amount numeric,
  p_profit_impact numeric,
  p_payment_method text,
  p_reason_note text,
  p_source_type text,
  p_receipt_image_url text,
  p_custom_fields jsonb,
  p_items jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry_id uuid;
  v_party_delta numeric := 0;
  v_item jsonb;
  v_item_id uuid;
  v_qty_delta numeric;
  v_unit text;
  v_unit_rate numeric;
  v_notes text;
  v_rem numeric;
begin
  -- Insert main ledger row
  insert into public.ledger_entries (
    org_id, business_id, party_id, created_by, entry_type,
    amount, profit_impact, payment_method, reason_note,
    source_type, receipt_image_url, custom_fields
  ) values (
    p_org_id, p_business_id, p_party_id, p_created_by, p_entry_type,
    p_amount, p_profit_impact, p_payment_method, p_reason_note,
    coalesce(p_source_type, 'manual'), p_receipt_image_url, coalesce(p_custom_fields, '{}'::jsonb)
  )
  returning id into v_entry_id;

  -- Compute party balance delta
  if p_party_id is not null then
    if p_entry_type = 'sale' and p_payment_method = 'udhaar' then
      v_party_delta := p_amount;
    elsif p_entry_type = 'purchase' and p_payment_method = 'udhaar' then
      v_party_delta := -p_amount;
    elsif p_entry_type = 'khata_receive' then
      v_party_delta := -p_amount;
    elsif p_entry_type = 'khata_give' then
      v_party_delta := p_amount;
    end if;

    if v_party_delta <> 0 then
      update public.parties
      set current_balance = current_balance + v_party_delta
      where id = p_party_id and org_id = p_org_id;
    end if;
  end if;

  -- Apply payment schedule settlement if linked
  if p_schedule_id is not null and p_entry_type in ('khata_receive', 'khata_give') then
    update public.payment_schedules
    set
      remaining_amount = greatest(0, remaining_amount - p_amount),
      status = case
        when greatest(0, remaining_amount - p_amount) = 0 then 'paid'
        else 'partial'
      end
    where id = p_schedule_id and org_id = p_org_id
    returning remaining_amount into v_rem;
  end if;

  -- Apply stock movements & upsert stock_balances
  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb))
  loop
    v_item_id := (v_item->>'item_id')::uuid;
    v_qty_delta := (v_item->>'quantity_delta')::numeric;
    v_unit := coalesce(v_item->>'unit', 'kg');
    v_unit_rate := coalesce((v_item->>'unit_rate')::numeric, 0);
    v_notes := v_item->>'notes';

    insert into public.stock_movements (
      org_id, ledger_entry_id, business_id, item_id,
      quantity_delta, unit, unit_rate, notes
    ) values (
      p_org_id, v_entry_id, p_business_id, v_item_id,
      v_qty_delta, v_unit, v_unit_rate, v_notes
    );

    insert into public.stock_balances (org_id, business_id, item_id, quantity, updated_at)
    values (p_org_id, p_business_id, v_item_id, v_qty_delta, now())
    on conflict (business_id, item_id)
    do update set
      quantity = public.stock_balances.quantity + excluded.quantity,
      updated_at = now();
  end loop;

  -- Audit log
  insert into public.audit_logs (
    org_id, actor_id, action, entity_type, entity_id, after_data
  ) values (
    p_org_id, p_created_by, 'create', 'ledger_entry', v_entry_id,
    jsonb_build_object(
      'entry_type', p_entry_type,
      'amount', p_amount,
      'profit_impact', p_profit_impact,
      'party_delta', v_party_delta,
      'source_type', p_source_type
    )
  );

  return jsonb_build_object('entry_id', v_entry_id, 'party_delta', v_party_delta);
end;
$$;

-- Never hard-delete financial rows: reverse safely with audit trail
create or replace function public.reverse_ledger_entry(
  p_org_id uuid,
  p_entry_id uuid,
  p_actor_id uuid,
  p_reason text default 'Reversed by admin'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry record;
  v_mv record;
  v_party_delta numeric := 0;
begin
  select * into v_entry
  from public.ledger_entries
  where id = p_entry_id and org_id = p_org_id
  for update;

  if not found then
    raise exception 'Ledger entry not found';
  end if;

  if v_entry.is_reversed then
    raise exception 'Ledger entry already reversed';
  end if;

  update public.ledger_entries
  set is_reversed = true
  where id = p_entry_id;

  -- Reverse party balance
  if v_entry.party_id is not null then
    if v_entry.entry_type = 'sale' and v_entry.payment_method = 'udhaar' then
      v_party_delta := -v_entry.amount;
    elsif v_entry.entry_type = 'purchase' and v_entry.payment_method = 'udhaar' then
      v_party_delta := v_entry.amount;
    elsif v_entry.entry_type = 'khata_receive' then
      v_party_delta := v_entry.amount;
    elsif v_entry.entry_type = 'khata_give' then
      v_party_delta := -v_entry.amount;
    end if;

    if v_party_delta <> 0 then
      update public.parties
      set current_balance = current_balance + v_party_delta
      where id = v_entry.party_id and org_id = p_org_id;
    end if;
  end if;

  -- Reverse stock movements
  for v_mv in select * from public.stock_movements where ledger_entry_id = p_entry_id
  loop
    insert into public.stock_movements (
      org_id, ledger_entry_id, business_id, item_id,
      quantity_delta, unit, unit_rate, notes
    ) values (
      p_org_id, p_entry_id, v_mv.business_id, v_mv.item_id,
      -v_mv.quantity_delta, v_mv.unit, v_mv.unit_rate, coalesce(p_reason, 'Reversal')
    );

    update public.stock_balances
    set quantity = quantity - v_mv.quantity_delta, updated_at = now()
    where business_id = v_mv.business_id and item_id = v_mv.item_id;
  end loop;

  insert into public.audit_logs (
    org_id, actor_id, action, entity_type, entity_id, before_data, after_data
  ) values (
    p_org_id, p_actor_id, 'reverse', 'ledger_entry', p_entry_id,
    to_jsonb(v_entry),
    jsonb_build_object('is_reversed', true, 'reason', p_reason)
  );

  return jsonb_build_object('reversed_entry_id', p_entry_id);
end;
$$;
