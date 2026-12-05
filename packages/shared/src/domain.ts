import { getLocalizedLabel, t, WEEKDAY_LABELS } from './i18n.js';
import type {
  Business,
  CommitEntryItemInput,
  DailyBusinessReportSlice,
  DailyReportSummary,
  DailyTeamReportSlice,
  EvaluatedSchedule,
  Item,
  LedgerEntry,
  LedgerEntryType,
  Organization,
  Party,
  PaymentMethod,
  PaymentSchedule,
  PaymentScheduleStatus,
  Profile,
  StockBalance,
  SupportedLanguage,
  Weekday,
} from './types.js';

export interface EntryImpactComputation {
  /** Change to party.current_balance (+ = lena hai increased, - = lena hai decreased / dena hai increased) */
  partyBalanceDelta: number;
  /** Stock movements with signed quantity_delta */
  stockMovements: Array<{
    item_id: string;
    quantity_delta: number;
    unit: string;
    unit_rate: number;
    notes: string | null;
  }>;
  /** Profit / loss impact (munafa / bachat) */
  profitImpact: number;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundQty(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

/**
 * Pure deterministic calculation of party khata balance delta, stock movements,
 * and net profit (munafa / bachat) impact for a single ledger entry.
 */
export function computeEntryImpacts(params: {
  entryType: LedgerEntryType;
  amount: number;
  paymentMethod: PaymentMethod;
  items?: CommitEntryItemInput[];
  itemCatalog?: Map<string, Item>;
  profitOverride?: number;
}): EntryImpactComputation {
  const { entryType, amount, paymentMethod, items = [], itemCatalog, profitOverride } = params;

  let partyBalanceDelta = 0;
  if (entryType === 'sale' && paymentMethod === 'udhaar') {
    // Customer bought on credit -> lena hai increases
    partyBalanceDelta = roundMoney(amount);
  } else if (entryType === 'purchase' && paymentMethod === 'udhaar') {
    // Bought from supplier on credit -> dena hai increases (balance decreases)
    partyBalanceDelta = roundMoney(-amount);
  } else if (entryType === 'khata_receive') {
    // Received money from party -> lena hai decreases
    partyBalanceDelta = roundMoney(-amount);
  } else if (entryType === 'khata_give') {
    // Paid money to party / gave udhaar -> lena hai increases (or dena hai reduces)
    partyBalanceDelta = roundMoney(amount);
  }

  let totalItemCost = 0;
  const stockMovements = items.map((line) => {
    const catalogItem = itemCatalog?.get(line.item_id);
    const unit = line.unit ?? catalogItem?.default_unit ?? 'kg';
    const unitRate =
      line.unit_rate !== undefined
        ? line.unit_rate
        : entryType === 'sale'
          ? (catalogItem?.sale_price ?? 0)
          : (catalogItem?.cost_price ?? 0);

    let sign = 0;
    if (line.direction === 'in') {
      sign = 1;
    } else if (line.direction === 'out') {
      sign = -1;
    } else if (entryType === 'purchase' || entryType === 'stock_in') {
      sign = 1;
    } else if (entryType === 'sale' || entryType === 'stock_out') {
      sign = -1;
    } else if (entryType === 'adjustment') {
      sign = line.quantity >= 0 ? 1 : -1;
    }

    const absQty = Math.abs(line.quantity);
    const delta = roundQty(sign * absQty);

    if (entryType === 'sale' && catalogItem) {
      totalItemCost += absQty * catalogItem.cost_price;
    }

    return {
      item_id: line.item_id,
      quantity_delta: delta,
      unit,
      unit_rate: roundMoney(unitRate),
      notes: line.notes ?? null,
    };
  });

  let profitImpact = 0;
  if (typeof profitOverride === 'number' && Number.isFinite(profitOverride)) {
    profitImpact = roundMoney(profitOverride);
  } else if (entryType === 'sale') {
    profitImpact = roundMoney(amount - totalItemCost);
  } else if (entryType === 'expense') {
    profitImpact = roundMoney(-Math.abs(amount));
  }

  return {
    partyBalanceDelta,
    stockMovements,
    profitImpact,
  };
}

const WEEKDAY_INDEX: Record<Weekday, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

const INDEX_TO_WEEKDAY: Weekday[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

export function getWeekdayFromDate(dateIso: string): Weekday {
  const d = new Date(`${dateIso.slice(0, 10)}T00:00:00Z`);
  return INDEX_TO_WEEKDAY[d.getUTCDay()];
}

function diffDaysUtc(laterDateIso: string, earlierDateIso: string): number {
  const a = Date.parse(`${laterDateIso.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${earlierDateIso.slice(0, 10)}T00:00:00Z`);
  return Math.floor((a - b) / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates whether a payment schedule is due today or overdue and calculates days_late.
 */
export function evaluateScheduleStatus(
  schedule: PaymentSchedule,
  referenceDateIso: string,
  party?: Party | null,
  business?: Business | null,
  lang: SupportedLanguage = 'rom_ur',
): EvaluatedSchedule {
  const todayStr = referenceDateIso.slice(0, 10);
  const todayWeekday = getWeekdayFromDate(todayStr);

  if (schedule.remaining_amount <= 0 || schedule.status === 'paid') {
    return {
      ...schedule,
      party_name: party?.name ?? 'Unknown Party',
      party_phone: party?.phone ?? null,
      business_name: business ? getLocalizedLabel(business, lang) : null,
      is_due_today: false,
      is_overdue: false,
      days_late: 0,
      computed_status: 'paid',
    };
  }

  let isDueToday = false;
  let daysLate = 0;

  if (schedule.due_date) {
    const dueStr = schedule.due_date.slice(0, 10);
    const delta = diffDaysUtc(todayStr, dueStr);
    if (delta === 0) {
      isDueToday = true;
    } else if (delta > 0) {
      daysLate = delta;
    }
  } else if (schedule.schedule_type === 'weekly' && schedule.weekday) {
    if (schedule.weekday === todayWeekday) {
      isDueToday = true;
    } else {
      // If weekly payment wasn't settled since its last scheduled weekday occurrence (and created before it)
      const todayIdx = WEEKDAY_INDEX[todayWeekday];
      const schedIdx = WEEKDAY_INDEX[schedule.weekday];
      const daysSinceSchedDay = (todayIdx - schedIdx + 7) % 7;
      const createdDaysAgo = diffDaysUtc(todayStr, schedule.created_at);
      if (daysSinceSchedDay > 0 && createdDaysAgo >= daysSinceSchedDay) {
        daysLate = daysSinceSchedDay;
      }
    }
  }

  const isOverdue = daysLate > 0;
  let computedStatus: PaymentScheduleStatus = schedule.status;
  if (isOverdue) {
    computedStatus = 'overdue';
  } else if (schedule.remaining_amount < schedule.expected_amount) {
    computedStatus = 'partial';
  } else {
    computedStatus = 'pending';
  }

  return {
    ...schedule,
    party_name: party?.name ?? 'Unknown Party',
    party_phone: party?.phone ?? null,
    business_name: business ? getLocalizedLabel(business, lang) : null,
    is_due_today: isDueToday,
    is_overdue: isOverdue,
    days_late: daysLate,
    computed_status: computedStatus,
  };
}

export function buildDailyReportSummary(params: {
  organization: Organization;
  reportDate: string;
  language?: SupportedLanguage;
  businesses: Business[];
  profiles: Profile[];
  entries: LedgerEntry[];
  items: Item[];
  stockBalances: StockBalance[];
  parties: Party[];
  schedules: PaymentSchedule[];
}): DailyReportSummary {
  const {
    organization,
    reportDate,
    language = organization.default_language,
    businesses,
    profiles,
    entries,
    items,
    stockBalances,
    parties,
    schedules,
  } = params;

  const targetDay = reportDate.slice(0, 10);
  const activeEntries = entries.filter(
    (e) => !e.is_reversed && e.created_at.slice(0, 10) === targetDay,
  );

  const bizMap = new Map(businesses.map((b) => [b.id, b]));
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const itemMap = new Map(items.map((i) => [i.id, i]));
  const partyMap = new Map(parties.map((p) => [p.id, p]));

  const businessSlices: DailyBusinessReportSlice[] = businesses
    .filter((b) => b.is_active)
    .map((biz) => {
      const bizEntries = activeEntries.filter((e) => e.business_id === biz.id);
      let inflow = 0;
      let outflow = 0;
      let expenses = 0;
      let netProfit = 0;
      let collections = 0;
      const highlights: string[] = [];

      for (const e of bizEntries) {
        if (e.entry_type === 'sale') inflow += e.amount;
        if (e.entry_type === 'purchase' || e.entry_type === 'khata_give') outflow += e.amount;
        if (e.entry_type === 'expense') expenses += e.amount;
        if (e.entry_type === 'khata_receive') collections += e.amount;
        netProfit += e.profit_impact;
        if (e.reason_note && highlights.length < 4) {
          highlights.push(e.reason_note);
        }
      }

      const lowStockItems = stockBalances
        .filter((sb) => sb.business_id === biz.id)
        .map((sb) => {
          const item = itemMap.get(sb.item_id);
          if (!item || !item.is_active) return null;
          if (sb.quantity <= item.low_stock_threshold) {
            return {
              item_name: getLocalizedLabel(item, language),
              quantity: sb.quantity,
              unit: item.default_unit,
              threshold: item.low_stock_threshold,
            };
          }
          return null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      return {
        business_id: biz.id,
        business_code: biz.code,
        business_name: getLocalizedLabel(biz, language),
        entry_count: bizEntries.length,
        inflow: roundMoney(inflow),
        outflow: roundMoney(outflow),
        expenses: roundMoney(expenses),
        net_profit: roundMoney(netProfit),
        collections: roundMoney(collections),
        low_stock_items: lowStockItems,
        highlights,
      };
    });

  const teamStats = new Map<string, DailyTeamReportSlice>();
  for (const profile of profiles.filter((p) => p.is_active)) {
    teamStats.set(profile.id, {
      user_id: profile.id,
      full_name: profile.full_name,
      role: profile.role,
      entry_count: 0,
      total_amount_handled: 0,
      businesses_touched: [],
      notes: [],
    });
  }

  for (const e of activeEntries) {
    const profile = profileMap.get(e.created_by);
    const existing = teamStats.get(e.created_by) ?? {
      user_id: e.created_by,
      full_name: profile?.full_name ?? 'Staff',
      role: profile?.role ?? 'staff',
      entry_count: 0,
      total_amount_handled: 0,
      businesses_touched: [],
      notes: [],
    };
    existing.entry_count += 1;
    existing.total_amount_handled = roundMoney(existing.total_amount_handled + e.amount);
    const biz = bizMap.get(e.business_id);
    if (biz) {
      const bizName = getLocalizedLabel(biz, language);
      if (!existing.businesses_touched.includes(bizName)) {
        existing.businesses_touched.push(bizName);
      }
    }
    if (e.reason_note && existing.notes.length < 3) {
      existing.notes.push(e.reason_note);
    }
    teamStats.set(e.created_by, existing);
  }

  const evaluatedSchedules = schedules
    .filter((s) => s.remaining_amount > 0 && s.status !== 'paid')
    .map((s) =>
      evaluateScheduleStatus(
        s,
        targetDay,
        partyMap.get(s.party_id),
        s.business_id ? bizMap.get(s.business_id) : null,
        language,
      ),
    );

  const dueToday = evaluatedSchedules.filter((s) => s.is_due_today);
  const overdue = evaluatedSchedules
    .filter((s) => s.is_overdue)
    .sort((a, b) => b.days_late - a.days_late);

  const totalReceivable = parties
    .filter((p) => p.is_active && p.current_balance > 0)
    .reduce((acc, p) => acc + p.current_balance, 0);
  const totalPayable = parties
    .filter((p) => p.is_active && p.current_balance < 0)
    .reduce((acc, p) => acc + Math.abs(p.current_balance), 0);

  return {
    org_id: organization.id,
    org_name: organization.name,
    currency_symbol: organization.currency_symbol,
    report_date: targetDay,
    language,
    totals: {
      inflow: roundMoney(businessSlices.reduce((s, b) => s + b.inflow, 0)),
      outflow: roundMoney(businessSlices.reduce((s, b) => s + b.outflow, 0)),
      expenses: roundMoney(businessSlices.reduce((s, b) => s + b.expenses, 0)),
      net_profit: roundMoney(businessSlices.reduce((s, b) => s + b.net_profit, 0)),
      total_receivable: roundMoney(totalReceivable),
      total_payable: roundMoney(totalPayable),
      collections_today: roundMoney(businessSlices.reduce((s, b) => s + b.collections, 0)),
    },
    businesses: businessSlices,
    team: Array.from(teamStats.values()).filter((m) => m.entry_count > 0),
    due_today: dueToday,
    overdue,
  };
}

export function formatPaymentReminderMessage(params: {
  language: SupportedLanguage;
  currencySymbol: string;
  schedule: EvaluatedSchedule;
  orgName: string;
}): string {
  const { language, currencySymbol, schedule, orgName } = params;
  const amountText = `${currencySymbol} ${schedule.remaining_amount.toLocaleString('en-US')}`;
  const weekdayLabel = schedule.weekday ? WEEKDAY_LABELS[schedule.weekday][language] : '';

  if (language === 'ur') {
    const lateNote = schedule.is_overdue
      ? ` (${schedule.days_late} ${t('ur', 'days_late_label')})`
      : '';
    return [
      `السلام علیکم ${schedule.party_name} صاحب،`,
      `${orgName} کی طرف سے یاد دہانی: آپ کے ذمے ${amountText} واجب الادا ہیں${lateNote}۔`,
      weekdayLabel ? `طے شدہ دن: ${weekdayLabel}` : '',
      'برائے مہربانی جلد ادائیگی کی تصدیق فرمائیں۔ شکریہ۔',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (language === 'en') {
    const lateNote = schedule.is_overdue
      ? ` (${schedule.days_late} ${t('en', 'days_late_label')})`
      : '';
    return [
      `Assalam-o-Alaikum ${schedule.party_name},`,
      `Payment reminder from ${orgName}: ${amountText} is currently due${lateNote}.`,
      weekdayLabel ? `Scheduled Day: ${weekdayLabel}` : '',
      'Please arrange payment at your earliest convenience. Thank you.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  // Default: Roman Urdu (rom_ur)
  const lateNote = schedule.is_overdue
    ? ` (${schedule.days_late} ${t('rom_ur', 'days_late_label')})`
    : '';
  return [
    `Assalam-o-Alaikum ${schedule.party_name} bhai,`,
    `${orgName} ki taraf se yaad-dehani: Aap ke zimme ${amountText} lena hai${lateNote}.`,
    weekdayLabel ? `Muqarrar din: ${weekdayLabel}` : '',
    'Meharbani farma kar jald adaigi kar dein ya confirm karein. Shukriya.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatDailyWhatsAppFallback(summary: DailyReportSummary): string {
  const { language: lang, currency_symbol: cur, totals } = summary;
  const fmt = (n: number) => `${cur} ${n.toLocaleString('en-US')}`;

  const lines: string[] = [
    `*${summary.org_name} — ${t(lang, 'today_summary')} (${summary.report_date})*`,
    '',
    `• ${t(lang, 'inflow_sales')}: ${fmt(totals.inflow)}`,
    `• ${t(lang, 'expenses')}: ${fmt(totals.expenses)}`,
    `• ${t(lang, 'net_profit')}: ${fmt(totals.net_profit)}`,
    `• ${t(lang, 'receivable')}: ${fmt(totals.total_receivable)}`,
    `• ${t(lang, 'payable')}: ${fmt(totals.total_payable)}`,
    '',
    `*${lang === 'ur' ? 'کاروبار وار تفصیل' : lang === 'en' ? 'Per-Business Breakdown' : 'Karobar War Tafseel'}:*`,
  ];

  for (const b of summary.businesses) {
    lines.push(
      `• *${b.business_name}* (${b.entry_count} entries): Sale ${fmt(b.inflow)} | Kharche ${fmt(b.expenses)} | Munafa ${fmt(b.net_profit)}`,
    );
    if (b.low_stock_items.length > 0) {
      const lowList = b.low_stock_items
        .map((i) => `${i.item_name} (${i.quantity} ${i.unit})`)
        .join(', ');
      lines.push(`  ⚠ Low Stock: ${lowList}`);
    }
  }

  lines.push('');
  lines.push(
    `*${t(lang, 'team_activity')}:*`,
  );
  if (summary.team.length === 0) {
    lines.push(`• ${lang === 'en' ? 'No team entries today.' : 'Aaj koi team entry nahi hui.'}`);
  } else {
    for (const member of summary.team) {
      lines.push(
        `• ${member.full_name} (${member.role}): ${member.entry_count} entries | ${fmt(member.total_amount_handled)}`,
      );
    }
  }

  lines.push('');
  lines.push(`*${t(lang, 'due_today')} (${summary.due_today.length}) & ${t(lang, 'late_payment')} (${summary.overdue.length}):*`);
  for (const d of summary.due_today.slice(0, 5)) {
    lines.push(`• [TODAY] ${d.party_name}: ${fmt(d.remaining_amount)}`);
  }
  for (const o of summary.overdue.slice(0, 5)) {
    lines.push(`• [LATE ${o.days_late}d] ${o.party_name}: ${fmt(o.remaining_amount)}`);
  }

  return lines.join('\n');
}
