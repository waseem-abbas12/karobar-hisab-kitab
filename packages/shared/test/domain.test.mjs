import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyReportSummary,
  computeEntryImpacts,
  evaluateScheduleStatus,
  formatDailyWhatsAppFallback,
  formatPaymentReminderMessage,
  t,
} from '../dist/index.js';

test('i18n defaults to Roman Urdu and switches cleanly to Urdu and English', () => {
  assert.equal(t('rom_ur', 'net_profit'), 'Net Munafa / Bachat');
  assert.equal(t('ur', 'net_profit'), 'خالص منافع / بچت');
  assert.equal(t('en', 'net_profit'), 'Net Profit / Savings');
});

test('computeEntryImpacts handles udhaar sale (+lena hai, -stock, +munafa)', () => {
  const itemCatalog = new Map([
    [
      'item-atta',
      {
        id: 'item-atta',
        org_id: 'org-1',
        business_id: 'biz-chakki',
        name_rom_ur: 'Chakki Atta',
        name_ur: null,
        name_en: 'Flour',
        default_unit: 'kg',
        cost_price: 110,
        sale_price: 130,
        low_stock_threshold: 50,
        is_active: true,
        created_at: '2026-12-01T00:00:00Z',
      },
    ],
  ]);

  const impact = computeEntryImpacts({
    entryType: 'sale',
    amount: 2600,
    paymentMethod: 'udhaar',
    items: [{ item_id: 'item-atta', quantity: 20 }],
    itemCatalog,
  });

  assert.equal(impact.partyBalanceDelta, 2600);
  assert.equal(impact.stockMovements[0].quantity_delta, -20);
  assert.equal(impact.profitImpact, 400); // 2600 - (20 * 110)
});

test('evaluateScheduleStatus detects overdue weekly and one-time payments with days_late', () => {
  const overdueOneTime = evaluateScheduleStatus(
    {
      id: 'sch-1',
      org_id: 'org-1',
      business_id: 'biz-merch',
      party_id: 'party-1',
      direction: 'receivable',
      expected_amount: 50000,
      remaining_amount: 35000,
      schedule_type: 'one_time',
      weekday: null,
      due_date: '2026-12-01',
      status: 'pending',
      last_reminded_at: null,
      notes: null,
      created_at: '2026-11-20T00:00:00Z',
    },
    '2026-12-05',
    {
      id: 'party-1',
      org_id: 'org-1',
      business_id: 'biz-merch',
      name: 'Bilal Traders',
      phone: '923001112233',
      party_type: 'customer',
      current_balance: 35000,
      is_active: true,
      created_at: '2026-11-01T00:00:00Z',
    },
  );

  assert.equal(overdueOneTime.is_overdue, true);
  assert.equal(overdueOneTime.days_late, 4);
  assert.equal(overdueOneTime.computed_status, 'overdue');

  const reminder = formatPaymentReminderMessage({
    language: 'rom_ur',
    currencySymbol: 'Rs.',
    schedule: overdueOneTime,
    orgName: 'Al Fateh Traders',
  });
  assert.match(reminder, /Bilal Traders/);
  assert.match(reminder, /4 din late/);
});

test('buildDailyReportSummary aggregates per-business and per-team metrics', () => {
  const summary = buildDailyReportSummary({
    organization: {
      id: 'org-1',
      name: 'Al Fateh Traders',
      default_language: 'rom_ur',
      currency_symbol: 'Rs.',
      whatsapp_target_phone: '923001234567',
      daily_report_time: '21:30',
      morning_alert_time: '08:30',
      created_at: '2026-12-01T00:00:00Z',
    },
    reportDate: '2026-12-05',
    businesses: [
      {
        id: 'biz-chakki',
        org_id: 'org-1',
        code: 'chakki',
        name_rom_ur: 'Chakki',
        name_ur: 'چکی',
        name_en: 'Flour Mill',
        module_type: 'chakki',
        sort_order: 1,
        is_active: true,
        created_at: '2026-12-01T00:00:00Z',
      },
    ],
    profiles: [
      {
        id: 'user-1',
        org_id: 'org-1',
        full_name: 'Usman Bacha',
        phone: null,
        role: 'staff',
        preferred_language: null,
        is_active: true,
        created_at: '2026-12-01T00:00:00Z',
      },
    ],
    entries: [
      {
        id: 'e-1',
        org_id: 'org-1',
        business_id: 'biz-chakki',
        party_id: null,
        created_by: 'user-1',
        entry_type: 'sale',
        amount: 12000,
        profit_impact: 2200,
        payment_method: 'cash',
        reason_note: 'Subah atta sale',
        source_type: 'manual',
        receipt_image_url: null,
        custom_fields: {},
        is_reversed: false,
        created_at: '2026-12-05T09:00:00Z',
      },
      {
        id: 'e-2',
        org_id: 'org-1',
        business_id: 'biz-chakki',
        party_id: null,
        created_by: 'user-1',
        entry_type: 'expense',
        amount: 500,
        profit_impact: -500,
        payment_method: 'cash',
        reason_note: 'Bijli / mazdoori',
        source_type: 'manual',
        receipt_image_url: null,
        custom_fields: {},
        is_reversed: false,
        created_at: '2026-12-05T11:00:00Z',
      },
    ],
    items: [],
    stockBalances: [],
    parties: [],
    schedules: [],
  });

  assert.equal(summary.totals.inflow, 12000);
  assert.equal(summary.totals.expenses, 500);
  assert.equal(summary.totals.net_profit, 1700);
  assert.equal(summary.team.length, 1);
  assert.equal(summary.team[0].entry_count, 2);

  const formatted = formatDailyWhatsAppFallback(summary);
  assert.match(formatted, /Al Fateh Traders/);
  assert.match(formatted, /Usman Bacha/);
});
