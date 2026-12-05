import type { SupportedLanguage, Weekday } from './types.js';

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['rom_ur', 'ur', 'en'] as const;

export const I18N_DICTIONARY = {
  app_title: {
    rom_ur: 'Karobar & Hisab Kitab',
    ur: 'کاروبار اور حساب کتاب',
    en: 'Business & Ledger Hub',
  },
  super_admin_hub: {
    rom_ur: 'Super Admin Command Center',
    ur: 'سپر ایڈمن کمانڈ سینٹر',
    en: 'Super Admin Command Center',
  },
  today_summary: {
    rom_ur: 'Aaj Ka Khulasa',
    ur: 'آج کا خلاصہ',
    en: "Today's Summary",
  },
  net_profit: {
    rom_ur: 'Net Munafa / Bachat',
    ur: 'خالص منافع / بچت',
    en: 'Net Profit / Savings',
  },
  inflow_sales: {
    rom_ur: 'Aamdani / Sale',
    ur: 'آمدنی / سیل',
    en: 'Inflow / Sales',
  },
  expenses: {
    rom_ur: 'Kharche',
    ur: 'اخراجات',
    en: 'Expenses',
  },
  receivable: {
    rom_ur: 'Lena Hai (Wasooli)',
    ur: 'لینا ہے (وصولی)',
    en: 'Receivable (Due In)',
  },
  payable: {
    rom_ur: 'Dena Hai (Adaigi)',
    ur: 'دینا ہے (ادائیگی)',
    en: 'Payable (Due Out)',
  },
  remaining_stock: {
    rom_ur: 'Bacha Hua Maal',
    ur: 'بچا ہوا مال',
    en: 'Remaining Stock',
  },
  late_payment: {
    rom_ur: 'Late Payment',
    ur: 'لیٹ پیمنٹ',
    en: 'Overdue Payment',
  },
  due_today: {
    rom_ur: 'Aaj Ki Wasooli',
    ur: 'آج کی وصولی',
    en: 'Due Today',
  },
  days_late_label: {
    rom_ur: 'din late',
    ur: 'دن لیٹ',
    en: 'days late',
  },
  add_business: {
    rom_ur: '+ Naya Karobar',
    ur: '+ نیا کاروبار',
    en: '+ Add Business',
  },
  quick_entry: {
    rom_ur: '+ Entry Likhein',
    ur: '+ انٹری لکھیں',
    en: '+ New Entry',
  },
  scan_parchi: {
    rom_ur: 'Parchi Scan Karein',
    ur: 'پرچی اسکین کریں',
    en: 'Scan Parchi',
  },
  confirm_and_post: {
    rom_ur: 'Tasdeeq Karein & Save',
    ur: 'تصدیق کریں اور محفوظ کریں',
    en: 'Confirm & Post',
  },
  cancel: {
    rom_ur: 'Cancel',
    ur: 'منسوخ کریں',
    en: 'Cancel',
  },
  send_whatsapp_reminder: {
    rom_ur: 'WhatsApp Yaad-Dehani Bhejein',
    ur: 'واٹس ایپ یاد دہانی بھیجیں',
    en: 'Send WhatsApp Reminder',
  },
  send_daily_report: {
    rom_ur: 'Daily WhatsApp Report Bhejein',
    ur: 'روزانہ واٹس ایپ رپورٹ بھیجیں',
    en: 'Send Daily WhatsApp Report',
  },
  team_manager: {
    rom_ur: 'Sub-Admin & Team',
    ur: 'سب ایڈمن اور ٹیم',
    en: 'Sub-Admin & Team',
  },
  customization_studio: {
    rom_ur: 'A-Z Customization',
    ur: 'اے ٹو زی کسٹمائزیشن',
    en: 'A-Z Customization',
  },
  payment_schedule: {
    rom_ur: 'Haftawar Wasooli Schedule',
    ur: 'ہفتہ وار وصولی شیڈول',
    en: 'Weekly Payment Schedule',
  },
  offline_queued: {
    rom_ur: 'Offline Save Ho Gaya (Net Aane Par Sync Hoga)',
    ur: 'آف لائن محفوظ ہو گیا (نیٹ آنے پر سنک ہوگا)',
    en: 'Saved Offline (Will Sync Online)',
  },
  human_review_note: {
    rom_ur: 'AI ne parchi parh li hai. Save karne se pehle check aur edit kar lein.',
    ur: 'اے آئی نے پرچی پڑھ لی ہے۔ محفوظ کرنے سے پہلے چیک اور ایڈٹ کر لیں۔',
    en: 'AI extracted this receipt. Review and edit fields before posting.',
  },
  unlock_pin: {
    rom_ur: 'Karobar Lock Kholein',
    ur: 'کاروبار لاک کھولیں',
    en: 'Unlock Business App',
  },
  language_label: {
    rom_ur: 'Zaban / Language',
    ur: 'زبان',
    en: 'Language',
  },
  business_overview: {
    rom_ur: 'Overview',
    ur: 'جائزہ',
    en: 'Overview',
  },
  stock_ledger: {
    rom_ur: 'Maal (+/- Stock)',
    ur: 'مال (+/- اسٹاک)',
    en: 'Stock (+/-)',
  },
  khata_payments: {
    rom_ur: 'Khata & Payments',
    ur: 'کھاتہ اور ادائیگیاں',
    en: 'Khata & Payments',
  },
  team_activity: {
    rom_ur: 'Team Ki Kaarkardagi',
    ur: 'ٹیم کی کارکردگی',
    en: 'Team Activity',
  },
  record_payment: {
    rom_ur: 'Wasooli Darj Karein',
    ur: 'وصولی درج کریں',
    en: 'Record Payment',
  },
  archive_item: {
    rom_ur: 'Band / Archive Karein',
    ur: 'بند / آرکائیو کریں',
    en: 'Archive / Disable',
  },
} as const;

export type I18nKey = keyof typeof I18N_DICTIONARY;

export const WEEKDAY_LABELS: Record<Weekday, Record<SupportedLanguage, string>> = {
  monday: { rom_ur: 'Peer (Mon)', ur: 'پیر', en: 'Monday' },
  tuesday: { rom_ur: 'Mangal (Tue)', ur: 'منگل', en: 'Tuesday' },
  wednesday: { rom_ur: 'Budh (Wed)', ur: 'بدھ', en: 'Wednesday' },
  thursday: { rom_ur: 'Jumerat (Thu)', ur: 'جمعرات', en: 'Thursday' },
  friday: { rom_ur: 'Juma (Fri)', ur: 'جمعہ', en: 'Friday' },
  saturday: { rom_ur: 'Hafta (Sat)', ur: 'ہفتہ', en: 'Saturday' },
  sunday: { rom_ur: 'Itwar (Sun)', ur: 'اتوار', en: 'Sunday' },
};

export function t(lang: SupportedLanguage, key: I18nKey): string {
  const entry = I18N_DICTIONARY[key];
  return entry[lang] ?? entry.rom_ur;
}

export function getLocalizedLabel(
  entity: {
    name_rom_ur?: string;
    name_ur?: string | null;
    name_en?: string | null;
    label_rom_ur?: string;
    label_ur?: string | null;
    label_en?: string | null;
  },
  lang: SupportedLanguage,
): string {
  const rom = entity.name_rom_ur ?? entity.label_rom_ur ?? '';
  const ur = entity.name_ur ?? entity.label_ur ?? null;
  const en = entity.name_en ?? entity.label_en ?? null;

  if (lang === 'ur') return ur && ur.trim() ? ur : rom;
  if (lang === 'en') return en && en.trim() ? en : rom;
  return rom;
}
