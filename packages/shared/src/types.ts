export type SupportedLanguage = 'rom_ur' | 'ur' | 'en';

export type UserRole = 'super_admin' | 'sub_admin' | 'staff';

export type BusinessModuleType = 'chakki' | 'godam' | 'merch' | 'dukaan' | 'custom';

export type CustomFieldAppliesTo = 'all' | 'transaction' | 'inventory' | 'party';

export type CustomFieldType = 'text' | 'number' | 'select' | 'date' | 'boolean';

export type PartyType = 'customer' | 'supplier' | 'both';

export type ScheduleDirection = 'receivable' | 'payable';

export type ScheduleType = 'weekly' | 'one_time';

export type Weekday =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type PaymentScheduleStatus = 'pending' | 'partial' | 'paid' | 'overdue';

export type LedgerEntryType =
  | 'sale'
  | 'purchase'
  | 'expense'
  | 'khata_receive'
  | 'khata_give'
  | 'stock_in'
  | 'stock_out'
  | 'adjustment';

export type PaymentMethod = 'cash' | 'bank' | 'wallet' | 'udhaar' | 'none';

export type EntrySourceType = 'manual' | 'camera_ai' | 'system';

export type AuditAction =
  | 'create'
  | 'update'
  | 'archive'
  | 'reverse'
  | 'whatsapp_sent'
  | 'ai_scan';

export interface Organization {
  id: string;
  name: string;
  default_language: SupportedLanguage;
  currency_symbol: string;
  whatsapp_target_phone: string | null;
  daily_report_time: string;
  morning_alert_time: string;
  created_at: string;
}

export interface Profile {
  id: string;
  org_id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  preferred_language: SupportedLanguage | null;
  is_active: boolean;
  created_at: string;
}

export interface Business {
  id: string;
  org_id: string;
  code: string;
  name_rom_ur: string;
  name_ur: string | null;
  name_en: string | null;
  module_type: BusinessModuleType;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface UserBusinessAccess {
  id: string;
  org_id: string;
  user_id: string;
  business_id: string;
  can_view: boolean;
  can_create: boolean;
  can_scan_ai: boolean;
  can_manage_payments: boolean;
  can_view_profit: boolean;
  created_at: string;
}

export interface CustomFieldDefinition {
  id: string;
  org_id: string;
  business_id: string | null;
  applies_to: CustomFieldAppliesTo;
  field_key: string;
  label_rom_ur: string;
  label_ur: string | null;
  label_en: string | null;
  field_type: CustomFieldType;
  options_json: string[];
  is_required: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Item {
  id: string;
  org_id: string;
  business_id: string | null;
  name_rom_ur: string;
  name_ur: string | null;
  name_en: string | null;
  default_unit: string;
  cost_price: number;
  sale_price: number;
  low_stock_threshold: number;
  is_active: boolean;
  created_at: string;
}

export interface StockBalance {
  id: string;
  org_id: string;
  business_id: string;
  item_id: string;
  quantity: number;
  updated_at: string;
}

export interface Party {
  id: string;
  org_id: string;
  business_id: string | null;
  name: string;
  phone: string | null;
  party_type: PartyType;
  /** Positive = lena hai (receivable), Negative = dena hai (payable) */
  current_balance: number;
  is_active: boolean;
  created_at: string;
}

export interface PaymentSchedule {
  id: string;
  org_id: string;
  business_id: string | null;
  party_id: string;
  direction: ScheduleDirection;
  expected_amount: number;
  remaining_amount: number;
  schedule_type: ScheduleType;
  weekday: Weekday | null;
  due_date: string | null;
  status: PaymentScheduleStatus;
  last_reminded_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface LedgerEntry {
  id: string;
  org_id: string;
  business_id: string;
  party_id: string | null;
  created_by: string;
  entry_type: LedgerEntryType;
  amount: number;
  profit_impact: number;
  payment_method: PaymentMethod;
  reason_note: string | null;
  source_type: EntrySourceType;
  receipt_image_url: string | null;
  custom_fields: Record<string, string | number | boolean | null>;
  is_reversed: boolean;
  created_at: string;
}

export interface StockMovement {
  id: string;
  org_id: string;
  ledger_entry_id: string | null;
  business_id: string;
  item_id: string;
  quantity_delta: number;
  unit: string;
  unit_rate: number;
  notes: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  org_id: string;
  actor_id: string | null;
  action: AuditAction;
  entity_type: string;
  entity_id: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  created_at: string;
}

export interface ParsedParchiItem {
  name: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface ParsedParchiResult {
  suggested_business_code: string | null;
  suggested_entry_type: LedgerEntryType;
  party_name: string | null;
  amount: number;
  payment_method: PaymentMethod;
  items: ParsedParchiItem[];
  reason_note: string;
  confidence: number;
}

export interface CommitEntryItemInput {
  item_id: string;
  quantity: number;
  unit?: string;
  unit_rate?: number;
  /** Optional explicit direction override; otherwise derived from entry_type */
  direction?: 'in' | 'out';
  notes?: string;
}

export interface CommitEntryRequest {
  org_id: string;
  business_id: string;
  party_id?: string | null;
  schedule_id?: string | null;
  created_by: string;
  entry_type: LedgerEntryType;
  amount: number;
  payment_method: PaymentMethod;
  reason_note?: string | null;
  source_type?: EntrySourceType;
  receipt_image_url?: string | null;
  custom_fields?: Record<string, string | number | boolean | null>;
  items?: CommitEntryItemInput[];
  /** Optional explicit profit override when cost isn't item-derived */
  profit_override?: number;
}

export interface EvaluatedSchedule extends PaymentSchedule {
  party_name: string;
  party_phone: string | null;
  business_name: string | null;
  is_due_today: boolean;
  is_overdue: boolean;
  days_late: number;
  computed_status: PaymentScheduleStatus;
}

export interface DailyBusinessReportSlice {
  business_id: string;
  business_code: string;
  business_name: string;
  entry_count: number;
  inflow: number;
  outflow: number;
  expenses: number;
  net_profit: number;
  collections: number;
  low_stock_items: Array<{ item_name: string; quantity: number; unit: string; threshold: number }>;
  highlights: string[];
}

export interface DailyTeamReportSlice {
  user_id: string;
  full_name: string;
  role: UserRole;
  entry_count: number;
  total_amount_handled: number;
  businesses_touched: string[];
  notes: string[];
}

export interface DailyReportSummary {
  org_id: string;
  org_name: string;
  currency_symbol: string;
  report_date: string;
  language: SupportedLanguage;
  totals: {
    inflow: number;
    outflow: number;
    expenses: number;
    net_profit: number;
    total_receivable: number;
    total_payable: number;
    collections_today: number;
  };
  businesses: DailyBusinessReportSlice[];
  team: DailyTeamReportSlice[];
  due_today: EvaluatedSchedule[];
  overdue: EvaluatedSchedule[];
}
