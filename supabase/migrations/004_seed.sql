-- 004_seed.sql
-- Seeds an initial Organization with the 4 starter businesses:
-- Chakki, Godam, Merch / Market Ledger, and Dukaan, plus starter items & custom fields.

do $$
declare
  v_org_id uuid := '11111111-1111-1111-1111-111111111111';
  v_chakki_id uuid := '22222222-2222-2222-2222-222222222201';
  v_godam_id uuid := '22222222-2222-2222-2222-222222222202';
  v_merch_id uuid := '22222222-2222-2222-2222-222222222203';
  v_dukaan_id uuid := '22222222-2222-2222-2222-222222222204';
begin
  insert into public.organizations (
    id, name, default_language, currency_symbol, whatsapp_target_phone, daily_report_time, morning_alert_time
  ) values (
    v_org_id, 'Al-Madina Multi Business', 'rom_ur', 'Rs.', '923001234567', '21:30', '08:30'
  ) on conflict (id) do nothing;

  insert into public.businesses (id, org_id, code, name_rom_ur, name_ur, name_en, module_type, sort_order) values
    (v_chakki_id, v_org_id, 'chakki', 'Chakki (Pisai & Atta)', 'چکی (پسائی اور آٹا)', 'Chakki (Flour Mill)', 'chakki', 1),
    (v_godam_id, v_org_id, 'godam', 'Godam (Stock & Maal)', 'گودام (اسٹاک اور مال)', 'Godam (Warehouse)', 'godam', 2),
    (v_merch_id, v_org_id, 'merch', 'Merch / Market Khata', 'مرچنٹ / مارکیٹ کھاتہ', 'Merch / Market Ledger', 'merch', 3),
    (v_dukaan_id, v_org_id, 'dukaan', 'Dukaan (Counter Sale)', 'دکان (کاؤنٹر سیل)', 'Dukaan (Retail Shop)', 'dukaan', 4)
  on conflict (org_id, code) do nothing;

  insert into public.items (org_id, business_id, name_rom_ur, name_ur, name_en, default_unit, cost_price, sale_price, low_stock_threshold) values
    (v_org_id, v_chakki_id, 'Gandum (Raw Wheat)', 'گندم', 'Raw Wheat', 'kg', 95, 105, 500),
    (v_org_id, v_chakki_id, 'Chakki Atta', 'چکی آٹا', 'Whole Wheat Flour', 'kg', 110, 130, 300),
    (v_org_id, v_godam_id, 'Chawal (Basmati Bori)', 'چاول (باسمتی بوری)', 'Basmati Rice Bag', 'bori', 7200, 7800, 20),
    (v_org_id, v_dukaan_id, 'Cheeni 50kg Bori', 'چینی 50 کلو بوری', 'Sugar 50kg Bag', 'bori', 6500, 6950, 10)
  on conflict do nothing;

  insert into public.custom_field_definitions (
    org_id, business_id, applies_to, field_key, label_rom_ur, label_ur, label_en, field_type, options_json, is_required
  ) values
    (v_org_id, v_chakki_id, 'transaction', 'shift_name', 'Shift / Waqt', 'شفٹ / وقت', 'Shift', 'select', '["Subah","Shaam","Raat"]'::jsonb, false),
    (v_org_id, v_godam_id, 'transaction', 'vehicle_no', 'Gari / Truck No.', 'گاڑی نمبر', 'Vehicle Number', 'text', '[]'::jsonb, false),
    (v_org_id, null, 'transaction', 'parchi_ref', 'Parchi / Bill No.', 'پرچی / بل نمبر', 'Receipt Ref #', 'text', '[]'::jsonb, false)
  on conflict do nothing;
end $$;
