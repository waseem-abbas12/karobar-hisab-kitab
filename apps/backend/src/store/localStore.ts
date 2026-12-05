import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeEntryImpacts,
  roundMoney,
  roundQty,
  type AuditLog,
  type Business,
  type CommitEntryRequest,
  type CustomFieldDefinition,
  type Item,
  type LedgerEntry,
  type Organization,
  type Party,
  type PaymentSchedule,
  type Profile,
  type StockBalance,
  type UserBusinessAccess,
} from '@karobar/shared';
import type { DataStore, OrgSnapshot } from './types.js';

export const DEFAULT_ORG_ID = '11111111-1111-1111-1111-111111111111';
export const DEFAULT_SUPER_ADMIN_ID = '33333333-3333-3333-3333-333333333301';

export function createSeedSnapshot(): OrgSnapshot {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const fourDaysAgo = new Date(Date.now() - 4 * 86400_000).toISOString().slice(0, 10);

  const bizChakki = '22222222-2222-2222-2222-222222222201';
  const bizGodam = '22222222-2222-2222-2222-222222222202';
  const bizMerch = '22222222-2222-2222-2222-222222222203';
  const bizDukaan = '22222222-2222-2222-2222-222222222204';

  const superAdminId = DEFAULT_SUPER_ADMIN_ID;
  const subAdminId = '33333333-3333-3333-3333-333333333302';
  const staffId = '33333333-3333-3333-3333-333333333303';

  const itemWheat = '44444444-4444-4444-4444-444444444401';
  const itemAtta = '44444444-4444-4444-4444-444444444402';
  const itemRice = '44444444-4444-4444-4444-444444444403';
  const itemSugar = '44444444-4444-4444-4444-444444444404';

  const partyBilal = '55555555-5555-5555-5555-555555555501';
  const partyKarim = '55555555-5555-5555-5555-555555555502';

  return {
    organization: {
      id: DEFAULT_ORG_ID,
      name: 'Al-Madina Multi Business',
      default_language: 'rom_ur',
      currency_symbol: 'Rs.',
      whatsapp_target_phone: '923001234567',
      daily_report_time: '21:30',
      morning_alert_time: '08:30',
      created_at: now,
    },
    businesses: [
      {
        id: bizChakki,
        org_id: DEFAULT_ORG_ID,
        code: 'chakki',
        name_rom_ur: 'Chakki (Pisai & Atta)',
        name_ur: 'چکی (پسائی اور آٹا)',
        name_en: 'Chakki (Flour Mill)',
        module_type: 'chakki',
        sort_order: 1,
        is_active: true,
        created_at: now,
      },
      {
        id: bizGodam,
        org_id: DEFAULT_ORG_ID,
        code: 'godam',
        name_rom_ur: 'Godam (Stock & Maal)',
        name_ur: 'گودام (اسٹاک اور مال)',
        name_en: 'Godam (Warehouse)',
        module_type: 'godam',
        sort_order: 2,
        is_active: true,
        created_at: now,
      },
      {
        id: bizMerch,
        org_id: DEFAULT_ORG_ID,
        code: 'merch',
        name_rom_ur: 'Merch / Market Khata',
        name_ur: 'مرچنٹ / مارکیٹ کھاتہ',
        name_en: 'Merch / Market Ledger',
        module_type: 'merch',
        sort_order: 3,
        is_active: true,
        created_at: now,
      },
      {
        id: bizDukaan,
        org_id: DEFAULT_ORG_ID,
        code: 'dukaan',
        name_rom_ur: 'Dukaan (Counter Sale)',
        name_ur: 'دکان (کاؤنٹر سیل)',
        name_en: 'Dukaan (Retail Shop)',
        module_type: 'dukaan',
        sort_order: 4,
        is_active: true,
        created_at: now,
      },
    ],
    profiles: [
      {
        id: superAdminId,
        org_id: DEFAULT_ORG_ID,
        full_name: 'Haji Sahab (Super Admin)',
        phone: '923001234567',
        role: 'super_admin',
        preferred_language: 'rom_ur',
        is_active: true,
        created_at: now,
      },
      {
        id: subAdminId,
        org_id: DEFAULT_ORG_ID,
        full_name: 'Tariq Sub-Admin',
        phone: '923007654321',
        role: 'sub_admin',
        preferred_language: 'rom_ur',
        is_active: true,
        created_at: now,
      },
      {
        id: staffId,
        org_id: DEFAULT_ORG_ID,
        full_name: 'Usman Bacha (Operator)',
        phone: '923009876543',
        role: 'staff',
        preferred_language: 'rom_ur',
        is_active: true,
        created_at: now,
      },
    ],
    userBusinessAccess: [
      {
        id: '66666666-6666-6666-6666-666666666601',
        org_id: DEFAULT_ORG_ID,
        user_id: subAdminId,
        business_id: bizChakki,
        can_view: true,
        can_create: true,
        can_scan_ai: true,
        can_manage_payments: true,
        can_view_profit: true,
        created_at: now,
      },
      {
        id: '66666666-6666-6666-6666-666666666602',
        org_id: DEFAULT_ORG_ID,
        user_id: subAdminId,
        business_id: bizGodam,
        can_view: true,
        can_create: true,
        can_scan_ai: true,
        can_manage_payments: true,
        can_view_profit: true,
        created_at: now,
      },
      {
        id: '66666666-6666-6666-6666-666666666603',
        org_id: DEFAULT_ORG_ID,
        user_id: staffId,
        business_id: bizDukaan,
        can_view: true,
        can_create: true,
        can_scan_ai: true,
        can_manage_payments: false,
        can_view_profit: false,
        created_at: now,
      },
      {
        id: '66666666-6666-6666-6666-666666666604',
        org_id: DEFAULT_ORG_ID,
        user_id: staffId,
        business_id: bizChakki,
        can_view: true,
        can_create: true,
        can_scan_ai: true,
        can_manage_payments: false,
        can_view_profit: false,
        created_at: now,
      },
    ],
    customFields: [
      {
        id: '77777777-7777-7777-7777-777777777701',
        org_id: DEFAULT_ORG_ID,
        business_id: bizChakki,
        applies_to: 'transaction',
        field_key: 'shift_name',
        label_rom_ur: 'Shift / Waqt',
        label_ur: 'شفٹ / وقت',
        label_en: 'Shift',
        field_type: 'select',
        options_json: ['Subah', 'Shaam', 'Raat'],
        is_required: false,
        is_active: true,
        created_at: now,
      },
      {
        id: '77777777-7777-7777-7777-777777777702',
        org_id: DEFAULT_ORG_ID,
        business_id: bizGodam,
        applies_to: 'transaction',
        field_key: 'vehicle_no',
        label_rom_ur: 'Gari / Truck No.',
        label_ur: 'گاڑی نمبر',
        label_en: 'Vehicle Number',
        field_type: 'text',
        options_json: [],
        is_required: false,
        is_active: true,
        created_at: now,
      },
      {
        id: '77777777-7777-7777-7777-777777777703',
        org_id: DEFAULT_ORG_ID,
        business_id: null,
        applies_to: 'transaction',
        field_key: 'parchi_ref',
        label_rom_ur: 'Parchi / Bill No.',
        label_ur: 'پرچی / بل نمبر',
        label_en: 'Receipt Ref #',
        field_type: 'text',
        options_json: [],
        is_required: false,
        is_active: true,
        created_at: now,
      },
    ],
    items: [
      {
        id: itemWheat,
        org_id: DEFAULT_ORG_ID,
        business_id: bizChakki,
        name_rom_ur: 'Gandum (Raw Wheat)',
        name_ur: 'گندم',
        name_en: 'Raw Wheat',
        default_unit: 'kg',
        cost_price: 95,
        sale_price: 105,
        low_stock_threshold: 500,
        is_active: true,
        created_at: now,
      },
      {
        id: itemAtta,
        org_id: DEFAULT_ORG_ID,
        business_id: bizChakki,
        name_rom_ur: 'Chakki Atta',
        name_ur: 'چکی آٹا',
        name_en: 'Whole Wheat Flour',
        default_unit: 'kg',
        cost_price: 110,
        sale_price: 130,
        low_stock_threshold: 300,
        is_active: true,
        created_at: now,
      },
      {
        id: itemRice,
        org_id: DEFAULT_ORG_ID,
        business_id: bizGodam,
        name_rom_ur: 'Chawal (Basmati Bori)',
        name_ur: 'چاول (باسمتی بوری)',
        name_en: 'Basmati Rice Bag',
        default_unit: 'bori',
        cost_price: 7200,
        sale_price: 7800,
        low_stock_threshold: 20,
        is_active: true,
        created_at: now,
      },
      {
        id: itemSugar,
        org_id: DEFAULT_ORG_ID,
        business_id: bizDukaan,
        name_rom_ur: 'Cheeni 50kg Bori',
        name_ur: 'چینی 50 کلو بوری',
        name_en: 'Sugar 50kg Bag',
        default_unit: 'bori',
        cost_price: 6500,
        sale_price: 6950,
        low_stock_threshold: 10,
        is_active: true,
        created_at: now,
      },
    ],
    stockBalances: [
      { id: 'sb-1', org_id: DEFAULT_ORG_ID, business_id: bizChakki, item_id: itemWheat, quantity: 2400, updated_at: now },
      { id: 'sb-2', org_id: DEFAULT_ORG_ID, business_id: bizChakki, item_id: itemAtta, quantity: 650, updated_at: now },
      { id: 'sb-3', org_id: DEFAULT_ORG_ID, business_id: bizGodam, item_id: itemRice, quantity: 85, updated_at: now },
      { id: 'sb-4', org_id: DEFAULT_ORG_ID, business_id: bizDukaan, item_id: itemSugar, quantity: 14, updated_at: now },
    ],
    parties: [
      {
        id: partyBilal,
        org_id: DEFAULT_ORG_ID,
        business_id: bizMerch,
        name: 'Bilal Traders',
        phone: '923001112233',
        party_type: 'customer',
        current_balance: 45000, // lena hai
        is_active: true,
        created_at: now,
      },
      {
        id: partyKarim,
        org_id: DEFAULT_ORG_ID,
        business_id: bizGodam,
        name: 'Karim Flour & Grain Supplier',
        phone: '923004445566',
        party_type: 'supplier',
        current_balance: -28000, // dena hai
        is_active: true,
        created_at: now,
      },
    ],
    schedules: [
      {
        id: '88888888-8888-8888-8888-888888888801',
        org_id: DEFAULT_ORG_ID,
        business_id: bizMerch,
        party_id: partyBilal,
        direction: 'receivable',
        expected_amount: 45000,
        remaining_amount: 45000,
        schedule_type: 'one_time',
        weekday: null,
        due_date: fourDaysAgo,
        status: 'overdue',
        last_reminded_at: null,
        notes: 'Pichle hafte ki atta + chawal udhaar parchi',
        created_at: now,
      },
      {
        id: '88888888-8888-8888-8888-888888888802',
        org_id: DEFAULT_ORG_ID,
        business_id: bizGodam,
        party_id: partyKarim,
        direction: 'payable',
        expected_amount: 28000,
        remaining_amount: 28000,
        schedule_type: 'weekly',
        weekday: 'saturday',
        due_date: today,
        status: 'pending',
        last_reminded_at: null,
        notes: 'Haftawar gandum supplier adaigi',
        created_at: now,
      },
    ],
    entries: [
      {
        id: '99999999-9999-9999-9999-999999999901',
        org_id: DEFAULT_ORG_ID,
        business_id: bizDukaan,
        party_id: null,
        created_by: staffId,
        entry_type: 'sale',
        amount: 20850,
        profit_impact: 1350,
        payment_method: 'cash',
        reason_note: 'Subah counter cheeni 3 bori cash sale',
        source_type: 'manual',
        receipt_image_url: null,
        custom_fields: { parchi_ref: 'DK-101' },
        is_reversed: false,
        created_at: now,
      },
      {
        id: '99999999-9999-9999-9999-999999999902',
        org_id: DEFAULT_ORG_ID,
        business_id: bizChakki,
        party_id: null,
        created_by: subAdminId,
        entry_type: 'expense',
        amount: 1800,
        profit_impact: -1800,
        payment_method: 'cash',
        reason_note: 'Chakki bijli & mazdoori kharcha',
        source_type: 'manual',
        receipt_image_url: null,
        custom_fields: { shift_name: 'Subah' },
        is_reversed: false,
        created_at: now,
      },
    ],
    stockMovements: [],
    auditLogs: [],
  };
}

export class LocalPilotStore implements DataStore {
  private snapshot: OrgSnapshot;
  private filePath: string | null;

  constructor(options?: { filePath?: string | null; seed?: OrgSnapshot }) {
    this.filePath = options?.filePath ?? null;
    if (this.filePath && fs.existsSync(this.filePath)) {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      this.snapshot = JSON.parse(raw) as OrgSnapshot;
    } else {
      this.snapshot = options?.seed ?? createSeedSnapshot();
      this.persist();
    }
  }

  private persist(): void {
    if (!this.filePath) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.snapshot, null, 2), 'utf-8');
  }

  async getSnapshot(_orgId: string): Promise<OrgSnapshot> {
    return structuredClone(this.snapshot);
  }

  async getProfileById(userId: string): Promise<Profile | null> {
    return this.snapshot.profiles.find((p) => p.id === userId) ?? null;
  }

  async updateOrganization(
    orgId: string,
    actorId: string,
    patch: Partial<Organization>,
  ): Promise<Organization> {
    const before = { ...this.snapshot.organization };
    this.snapshot.organization = {
      ...this.snapshot.organization,
      ...patch,
      id: orgId,
    };
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'update',
      entity_type: 'organization',
      entity_id: orgId,
      before_data: before,
      after_data: this.snapshot.organization as unknown as Record<string, unknown>,
    });
    this.persist();
    return structuredClone(this.snapshot.organization);
  }

  async upsertBusiness(
    orgId: string,
    actorId: string,
    input: Partial<Business> & { code: string; name_rom_ur: string },
  ): Promise<Business> {
    const now = new Date().toISOString();
    const existingIdx = input.id
      ? this.snapshot.businesses.findIndex((b) => b.id === input.id)
      : this.snapshot.businesses.findIndex((b) => b.code === input.code);

    if (existingIdx >= 0) {
      const before = { ...this.snapshot.businesses[existingIdx] };
      const updated: Business = {
        ...before,
        ...input,
        org_id: orgId,
      };
      this.snapshot.businesses[existingIdx] = updated;
      await this.appendAuditLog({
        org_id: orgId,
        actor_id: actorId,
        action: 'update',
        entity_type: 'business',
        entity_id: updated.id,
        before_data: before as unknown as Record<string, unknown>,
        after_data: updated as unknown as Record<string, unknown>,
      });
      this.persist();
      return structuredClone(updated);
    }

    const created: Business = {
      id: input.id ?? crypto.randomUUID(),
      org_id: orgId,
      code: input.code,
      name_rom_ur: input.name_rom_ur,
      name_ur: input.name_ur ?? null,
      name_en: input.name_en ?? null,
      module_type: input.module_type ?? 'custom',
      sort_order: input.sort_order ?? this.snapshot.businesses.length + 1,
      is_active: input.is_active ?? true,
      created_at: now,
    };
    this.snapshot.businesses.push(created);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'create',
      entity_type: 'business',
      entity_id: created.id,
      before_data: null,
      after_data: created as unknown as Record<string, unknown>,
    });
    this.persist();
    return structuredClone(created);
  }

  async archiveBusiness(
    orgId: string,
    actorId: string,
    businessId: string,
    isActive: boolean,
  ): Promise<Business> {
    const biz = this.snapshot.businesses.find((b) => b.id === businessId);
    if (!biz) throw new Error('Business not found');
    const before = { ...biz };
    biz.is_active = isActive;
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'archive',
      entity_type: 'business',
      entity_id: biz.id,
      before_data: before as unknown as Record<string, unknown>,
      after_data: biz as unknown as Record<string, unknown>,
    });
    this.persist();
    return structuredClone(biz);
  }

  async upsertItem(
    orgId: string,
    actorId: string,
    input: Partial<Item> & { name_rom_ur: string },
  ): Promise<Item> {
    const now = new Date().toISOString();
    const idx = input.id ? this.snapshot.items.findIndex((i) => i.id === input.id) : -1;
    if (idx >= 0) {
      const before = { ...this.snapshot.items[idx] };
      const updated: Item = { ...before, ...input, org_id: orgId };
      this.snapshot.items[idx] = updated;
      await this.appendAuditLog({
        org_id: orgId,
        actor_id: actorId,
        action: 'update',
        entity_type: 'item',
        entity_id: updated.id,
        before_data: before as unknown as Record<string, unknown>,
        after_data: updated as unknown as Record<string, unknown>,
      });
      this.persist();
      return structuredClone(updated);
    }

    const created: Item = {
      id: input.id ?? crypto.randomUUID(),
      org_id: orgId,
      business_id: input.business_id ?? null,
      name_rom_ur: input.name_rom_ur,
      name_ur: input.name_ur ?? null,
      name_en: input.name_en ?? null,
      default_unit: input.default_unit ?? 'kg',
      cost_price: input.cost_price ?? 0,
      sale_price: input.sale_price ?? 0,
      low_stock_threshold: input.low_stock_threshold ?? 0,
      is_active: input.is_active ?? true,
      created_at: now,
    };
    this.snapshot.items.push(created);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'create',
      entity_type: 'item',
      entity_id: created.id,
      before_data: null,
      after_data: created as unknown as Record<string, unknown>,
    });
    this.persist();
    return structuredClone(created);
  }

  async archiveItem(orgId: string, actorId: string, itemId: string, isActive: boolean): Promise<Item> {
    const item = this.snapshot.items.find((i) => i.id === itemId);
    if (!item) throw new Error('Item not found');
    const before = { ...item };
    item.is_active = isActive;
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'archive',
      entity_type: 'item',
      entity_id: item.id,
      before_data: before as unknown as Record<string, unknown>,
      after_data: item as unknown as Record<string, unknown>,
    });
    this.persist();
    return structuredClone(item);
  }

  async upsertCustomField(
    orgId: string,
    actorId: string,
    input: Partial<CustomFieldDefinition> & { field_key: string; label_rom_ur: string },
  ): Promise<CustomFieldDefinition> {
    const now = new Date().toISOString();
    const idx = input.id ? this.snapshot.customFields.findIndex((f) => f.id === input.id) : -1;
    if (idx >= 0) {
      const before = { ...this.snapshot.customFields[idx] };
      const updated: CustomFieldDefinition = { ...before, ...input, org_id: orgId };
      this.snapshot.customFields[idx] = updated;
      await this.appendAuditLog({
        org_id: orgId,
        actor_id: actorId,
        action: 'update',
        entity_type: 'custom_field',
        entity_id: updated.id,
        before_data: before as unknown as Record<string, unknown>,
        after_data: updated as unknown as Record<string, unknown>,
      });
      this.persist();
      return structuredClone(updated);
    }

    const created: CustomFieldDefinition = {
      id: input.id ?? crypto.randomUUID(),
      org_id: orgId,
      business_id: input.business_id ?? null,
      applies_to: input.applies_to ?? 'all',
      field_key: input.field_key,
      label_rom_ur: input.label_rom_ur,
      label_ur: input.label_ur ?? null,
      label_en: input.label_en ?? null,
      field_type: input.field_type ?? 'text',
      options_json: input.options_json ?? [],
      is_required: input.is_required ?? false,
      is_active: input.is_active ?? true,
      created_at: now,
    };
    this.snapshot.customFields.push(created);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'create',
      entity_type: 'custom_field',
      entity_id: created.id,
      before_data: null,
      after_data: created as unknown as Record<string, unknown>,
    });
    this.persist();
    return structuredClone(created);
  }

  async archiveCustomField(
    orgId: string,
    actorId: string,
    fieldId: string,
    isActive: boolean,
  ): Promise<CustomFieldDefinition> {
    const cf = this.snapshot.customFields.find((f) => f.id === fieldId);
    if (!cf) throw new Error('Custom field not found');
    const before = { ...cf };
    cf.is_active = isActive;
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'archive',
      entity_type: 'custom_field',
      entity_id: cf.id,
      before_data: before as unknown as Record<string, unknown>,
      after_data: cf as unknown as Record<string, unknown>,
    });
    this.persist();
    return structuredClone(cf);
  }

  async upsertParty(
    orgId: string,
    actorId: string,
    input: Partial<Party> & { name: string },
  ): Promise<Party> {
    const now = new Date().toISOString();
    const idx = input.id ? this.snapshot.parties.findIndex((p) => p.id === input.id) : -1;
    if (idx >= 0) {
      const before = { ...this.snapshot.parties[idx] };
      const updated: Party = { ...before, ...input, org_id: orgId };
      this.snapshot.parties[idx] = updated;
      await this.appendAuditLog({
        org_id: orgId,
        actor_id: actorId,
        action: 'update',
        entity_type: 'party',
        entity_id: updated.id,
        before_data: before as unknown as Record<string, unknown>,
        after_data: updated as unknown as Record<string, unknown>,
      });
      this.persist();
      return structuredClone(updated);
    }

    const created: Party = {
      id: input.id ?? crypto.randomUUID(),
      org_id: orgId,
      business_id: input.business_id ?? null,
      name: input.name,
      phone: input.phone ?? null,
      party_type: input.party_type ?? 'both',
      current_balance: input.current_balance ?? 0,
      is_active: input.is_active ?? true,
      created_at: now,
    };
    this.snapshot.parties.push(created);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'create',
      entity_type: 'party',
      entity_id: created.id,
      before_data: null,
      after_data: created as unknown as Record<string, unknown>,
    });
    this.persist();
    return structuredClone(created);
  }

  async upsertSchedule(
    orgId: string,
    actorId: string,
    input: Partial<PaymentSchedule> & { party_id: string; expected_amount: number },
  ): Promise<PaymentSchedule> {
    const now = new Date().toISOString();
    const idx = input.id ? this.snapshot.schedules.findIndex((s) => s.id === input.id) : -1;
    if (idx >= 0) {
      const before = { ...this.snapshot.schedules[idx] };
      const updated: PaymentSchedule = { ...before, ...input, org_id: orgId };
      this.snapshot.schedules[idx] = updated;
      await this.appendAuditLog({
        org_id: orgId,
        actor_id: actorId,
        action: 'update',
        entity_type: 'payment_schedule',
        entity_id: updated.id,
        before_data: before as unknown as Record<string, unknown>,
        after_data: updated as unknown as Record<string, unknown>,
      });
      this.persist();
      return structuredClone(updated);
    }

    const created: PaymentSchedule = {
      id: input.id ?? crypto.randomUUID(),
      org_id: orgId,
      business_id: input.business_id ?? null,
      party_id: input.party_id,
      direction: input.direction ?? 'receivable',
      expected_amount: input.expected_amount,
      remaining_amount: input.remaining_amount ?? input.expected_amount,
      schedule_type: input.schedule_type ?? 'weekly',
      weekday: input.weekday ?? null,
      due_date: input.due_date ?? null,
      status: input.status ?? 'pending',
      last_reminded_at: input.last_reminded_at ?? null,
      notes: input.notes ?? null,
      created_at: now,
    };
    this.snapshot.schedules.push(created);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'create',
      entity_type: 'payment_schedule',
      entity_id: created.id,
      before_data: null,
      after_data: created as unknown as Record<string, unknown>,
    });
    this.persist();
    return structuredClone(created);
  }

  async updateScheduleStatus(
    _orgId: string,
    scheduleId: string,
    patch: Partial<Pick<PaymentSchedule, 'status' | 'last_reminded_at' | 'remaining_amount'>>,
  ): Promise<PaymentSchedule> {
    const sched = this.snapshot.schedules.find((s) => s.id === scheduleId);
    if (!sched) throw new Error('Payment schedule not found');
    Object.assign(sched, patch);
    this.persist();
    return structuredClone(sched);
  }

  async upsertTeamMember(
    orgId: string,
    actorId: string,
    input: {
      id?: string;
      full_name: string;
      phone?: string | null;
      role: Profile['role'];
      is_active?: boolean;
      business_access?: Array<{
        business_id: string;
        can_view: boolean;
        can_create: boolean;
        can_scan_ai: boolean;
        can_manage_payments: boolean;
        can_view_profit: boolean;
      }>;
    },
  ): Promise<{ profile: Profile; access: UserBusinessAccess[] }> {
    const now = new Date().toISOString();
    let profile = input.id
      ? this.snapshot.profiles.find((p) => p.id === input.id)
      : undefined;

    if (profile) {
      const before = { ...profile };
      profile.full_name = input.full_name;
      profile.phone = input.phone ?? profile.phone;
      profile.role = input.role;
      if (input.is_active !== undefined) profile.is_active = input.is_active;
      await this.appendAuditLog({
        org_id: orgId,
        actor_id: actorId,
        action: 'update',
        entity_type: 'profile',
        entity_id: profile.id,
        before_data: before as unknown as Record<string, unknown>,
        after_data: profile as unknown as Record<string, unknown>,
      });
    } else {
      profile = {
        id: input.id ?? crypto.randomUUID(),
        org_id: orgId,
        full_name: input.full_name,
        phone: input.phone ?? null,
        role: input.role,
        preferred_language: 'rom_ur',
        is_active: input.is_active ?? true,
        created_at: now,
      };
      this.snapshot.profiles.push(profile);
      await this.appendAuditLog({
        org_id: orgId,
        actor_id: actorId,
        action: 'create',
        entity_type: 'profile',
        entity_id: profile.id,
        before_data: null,
        after_data: profile as unknown as Record<string, unknown>,
      });
    }

    if (input.business_access) {
      this.snapshot.userBusinessAccess = this.snapshot.userBusinessAccess.filter(
        (a) => a.user_id !== profile!.id,
      );
      for (const perm of input.business_access) {
        this.snapshot.userBusinessAccess.push({
          id: crypto.randomUUID(),
          org_id: orgId,
          user_id: profile.id,
          business_id: perm.business_id,
          can_view: perm.can_view,
          can_create: perm.can_create,
          can_scan_ai: perm.can_scan_ai,
          can_manage_payments: perm.can_manage_payments,
          can_view_profit: perm.can_view_profit,
          created_at: now,
        });
      }
    }

    this.persist();
    return {
      profile: structuredClone(profile),
      access: structuredClone(
        this.snapshot.userBusinessAccess.filter((a) => a.user_id === profile!.id),
      ),
    };
  }

  async commitEntry(input: CommitEntryRequest): Promise<{ entry: LedgerEntry; party_delta: number }> {
    const now = new Date().toISOString();
    const itemCatalog = new Map(this.snapshot.items.map((i) => [i.id, i]));
    const impacts = computeEntryImpacts({
      entryType: input.entry_type,
      amount: input.amount,
      paymentMethod: input.payment_method,
      items: input.items,
      itemCatalog,
      profitOverride: input.profit_override,
    });

    const entry: LedgerEntry = {
      id: crypto.randomUUID(),
      org_id: input.org_id,
      business_id: input.business_id,
      party_id: input.party_id ?? null,
      created_by: input.created_by,
      entry_type: input.entry_type,
      amount: roundMoney(input.amount),
      profit_impact: impacts.profitImpact,
      payment_method: input.payment_method,
      reason_note: input.reason_note ?? null,
      source_type: input.source_type ?? 'manual',
      receipt_image_url: input.receipt_image_url ?? null,
      custom_fields: input.custom_fields ?? {},
      is_reversed: false,
      created_at: now,
    };
    this.snapshot.entries.unshift(entry);

    if (entry.party_id && impacts.partyBalanceDelta !== 0) {
      const party = this.snapshot.parties.find((p) => p.id === entry.party_id);
      if (party) {
        party.current_balance = roundMoney(party.current_balance + impacts.partyBalanceDelta);
      }
    }

    if (
      input.schedule_id &&
      (entry.entry_type === 'khata_receive' || entry.entry_type === 'khata_give')
    ) {
      const sched = this.snapshot.schedules.find((s) => s.id === input.schedule_id);
      if (sched) {
        sched.remaining_amount = Math.max(0, roundMoney(sched.remaining_amount - entry.amount));
        sched.status = sched.remaining_amount === 0 ? 'paid' : 'partial';
      }
    }

    for (const mv of impacts.stockMovements) {
      this.snapshot.stockMovements.push({
        id: crypto.randomUUID(),
        org_id: entry.org_id,
        ledger_entry_id: entry.id,
        business_id: entry.business_id,
        item_id: mv.item_id,
        quantity_delta: mv.quantity_delta,
        unit: mv.unit,
        unit_rate: mv.unit_rate,
        notes: mv.notes,
        created_at: now,
      });

      let bal = this.snapshot.stockBalances.find(
        (sb) => sb.business_id === entry.business_id && sb.item_id === mv.item_id,
      );
      if (!bal) {
        bal = {
          id: crypto.randomUUID(),
          org_id: entry.org_id,
          business_id: entry.business_id,
          item_id: mv.item_id,
          quantity: 0,
          updated_at: now,
        };
        this.snapshot.stockBalances.push(bal);
      }
      bal.quantity = roundQty(bal.quantity + mv.quantity_delta);
      bal.updated_at = now;
    }

    await this.appendAuditLog({
      org_id: entry.org_id,
      actor_id: entry.created_by,
      action: 'create',
      entity_type: 'ledger_entry',
      entity_id: entry.id,
      before_data: null,
      after_data: {
        entry_type: entry.entry_type,
        amount: entry.amount,
        profit_impact: entry.profit_impact,
        party_delta: impacts.partyBalanceDelta,
        stock_movements: impacts.stockMovements.length,
      },
    });

    this.persist();
    return { entry: structuredClone(entry), party_delta: impacts.partyBalanceDelta };
  }

  async reverseEntry(
    orgId: string,
    entryId: string,
    actorId: string,
    reason = 'Reversed by admin',
  ): Promise<{ entry: LedgerEntry }> {
    const entry = this.snapshot.entries.find((e) => e.id === entryId && e.org_id === orgId);
    if (!entry) throw new Error('Ledger entry not found');
    if (entry.is_reversed) throw new Error('Ledger entry already reversed');

    const before = { ...entry };
    entry.is_reversed = true;

    const itemCatalog = new Map(this.snapshot.items.map((i) => [i.id, i]));
    const impacts = computeEntryImpacts({
      entryType: entry.entry_type,
      amount: entry.amount,
      paymentMethod: entry.payment_method,
      itemCatalog,
    });

    if (entry.party_id && impacts.partyBalanceDelta !== 0) {
      const party = this.snapshot.parties.find((p) => p.id === entry.party_id);
      if (party) {
        party.current_balance = roundMoney(party.current_balance - impacts.partyBalanceDelta);
      }
    }

    const now = new Date().toISOString();
    const linkedMovements = this.snapshot.stockMovements.filter(
      (m) => m.ledger_entry_id === entry.id,
    );
    for (const mv of linkedMovements) {
      this.snapshot.stockMovements.push({
        id: crypto.randomUUID(),
        org_id: orgId,
        ledger_entry_id: entry.id,
        business_id: mv.business_id,
        item_id: mv.item_id,
        quantity_delta: roundQty(-mv.quantity_delta),
        unit: mv.unit,
        unit_rate: mv.unit_rate,
        notes: reason,
        created_at: now,
      });

      const bal = this.snapshot.stockBalances.find(
        (sb) => sb.business_id === mv.business_id && sb.item_id === mv.item_id,
      );
      if (bal) {
        bal.quantity = roundQty(bal.quantity - mv.quantity_delta);
        bal.updated_at = now;
      }
    }

    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'reverse',
      entity_type: 'ledger_entry',
      entity_id: entry.id,
      before_data: before as unknown as Record<string, unknown>,
      after_data: { is_reversed: true, reason },
    });

    this.persist();
    return { entry: structuredClone(entry) };
  }

  async appendAuditLog(log: Omit<AuditLog, 'id' | 'created_at'>): Promise<AuditLog> {
    const entry: AuditLog = {
      ...log,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    this.snapshot.auditLogs.unshift(entry);
    if (this.snapshot.auditLogs.length > 500) {
      this.snapshot.auditLogs = this.snapshot.auditLogs.slice(0, 500);
    }
    this.persist();
    return entry;
  }
}
