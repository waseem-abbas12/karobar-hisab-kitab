import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  computeEntryImpacts,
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
  type StockMovement,
  type UserBusinessAccess,
} from '@karobar/shared';
import { config } from '../config.js';
import type { DataStore, OrgSnapshot } from './types.js';

export class SupabaseStore implements DataStore {
  private client: SupabaseClient;

  constructor() {
    this.client = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });
  }

  async getSnapshot(orgId: string): Promise<OrgSnapshot> {
    const [
      orgRes,
      bizRes,
      profRes,
      ubaRes,
      cfRes,
      itemsRes,
      sbRes,
      partiesRes,
      schedRes,
      entriesRes,
      mvRes,
      auditRes,
    ] = await Promise.all([
      this.client.from('organizations').select('*').eq('id', orgId).single(),
      this.client.from('businesses').select('*').eq('org_id', orgId).order('sort_order'),
      this.client.from('profiles').select('*').eq('org_id', orgId),
      this.client.from('user_business_access').select('*').eq('org_id', orgId),
      this.client.from('custom_field_definitions').select('*').eq('org_id', orgId),
      this.client.from('items').select('*').eq('org_id', orgId),
      this.client.from('stock_balances').select('*').eq('org_id', orgId),
      this.client.from('parties').select('*').eq('org_id', orgId),
      this.client.from('payment_schedules').select('*').eq('org_id', orgId),
      this.client
        .from('ledger_entries')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false })
        .limit(200),
      this.client
        .from('stock_movements')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false })
        .limit(200),
      this.client
        .from('audit_logs')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    if (orgRes.error) throw new Error(orgRes.error.message);

    return {
      organization: orgRes.data as Organization,
      businesses: (bizRes.data ?? []) as Business[],
      profiles: (profRes.data ?? []) as Profile[],
      userBusinessAccess: (ubaRes.data ?? []) as UserBusinessAccess[],
      customFields: (cfRes.data ?? []) as CustomFieldDefinition[],
      items: (itemsRes.data ?? []) as Item[],
      stockBalances: (sbRes.data ?? []) as StockBalance[],
      parties: (partiesRes.data ?? []) as Party[],
      schedules: (schedRes.data ?? []) as PaymentSchedule[],
      entries: (entriesRes.data ?? []) as LedgerEntry[],
      stockMovements: (mvRes.data ?? []) as StockMovement[],
      auditLogs: (auditRes.data ?? []) as AuditLog[],
    };
  }

  async getProfileById(userId: string): Promise<Profile | null> {
    const { data, error } = await this.client.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Profile | null) ?? null;
  }

  async updateOrganization(
    orgId: string,
    actorId: string,
    patch: Partial<Organization>,
  ): Promise<Organization> {
    const { data, error } = await this.client
      .from('organizations')
      .update(patch)
      .eq('id', orgId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'update',
      entity_type: 'organization',
      entity_id: orgId,
      before_data: null,
      after_data: patch as Record<string, unknown>,
    });
    return data as Organization;
  }

  async upsertBusiness(
    orgId: string,
    actorId: string,
    input: Partial<Business> & { code: string; name_rom_ur: string },
  ): Promise<Business> {
    const payload = { ...input, org_id: orgId };
    const { data, error } = await this.client
      .from('businesses')
      .upsert(payload, { onConflict: 'org_id,code' })
      .select()
      .single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: input.id ? 'update' : 'create',
      entity_type: 'business',
      entity_id: (data as Business).id,
      before_data: null,
      after_data: payload as Record<string, unknown>,
    });
    return data as Business;
  }

  async archiveBusiness(
    orgId: string,
    actorId: string,
    businessId: string,
    isActive: boolean,
  ): Promise<Business> {
    const { data, error } = await this.client
      .from('businesses')
      .update({ is_active: isActive })
      .eq('id', businessId)
      .eq('org_id', orgId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'archive',
      entity_type: 'business',
      entity_id: businessId,
      before_data: null,
      after_data: { is_active: isActive },
    });
    return data as Business;
  }

  async upsertItem(
    orgId: string,
    actorId: string,
    input: Partial<Item> & { name_rom_ur: string },
  ): Promise<Item> {
    const payload = { ...input, org_id: orgId };
    const { data, error } = await this.client.from('items').upsert(payload).select().single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: input.id ? 'update' : 'create',
      entity_type: 'item',
      entity_id: (data as Item).id,
      before_data: null,
      after_data: payload as Record<string, unknown>,
    });
    return data as Item;
  }

  async archiveItem(orgId: string, actorId: string, itemId: string, isActive: boolean): Promise<Item> {
    const { data, error } = await this.client
      .from('items')
      .update({ is_active: isActive })
      .eq('id', itemId)
      .eq('org_id', orgId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'archive',
      entity_type: 'item',
      entity_id: itemId,
      before_data: null,
      after_data: { is_active: isActive },
    });
    return data as Item;
  }

  async upsertCustomField(
    orgId: string,
    actorId: string,
    input: Partial<CustomFieldDefinition> & { field_key: string; label_rom_ur: string },
  ): Promise<CustomFieldDefinition> {
    const payload = { ...input, org_id: orgId };
    const { data, error } = await this.client
      .from('custom_field_definitions')
      .upsert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: input.id ? 'update' : 'create',
      entity_type: 'custom_field',
      entity_id: (data as CustomFieldDefinition).id,
      before_data: null,
      after_data: payload as Record<string, unknown>,
    });
    return data as CustomFieldDefinition;
  }

  async archiveCustomField(
    orgId: string,
    actorId: string,
    fieldId: string,
    isActive: boolean,
  ): Promise<CustomFieldDefinition> {
    const { data, error } = await this.client
      .from('custom_field_definitions')
      .update({ is_active: isActive })
      .eq('id', fieldId)
      .eq('org_id', orgId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: 'archive',
      entity_type: 'custom_field',
      entity_id: fieldId,
      before_data: null,
      after_data: { is_active: isActive },
    });
    return data as CustomFieldDefinition;
  }

  async upsertParty(
    orgId: string,
    actorId: string,
    input: Partial<Party> & { name: string },
  ): Promise<Party> {
    const payload = { ...input, org_id: orgId };
    const { data, error } = await this.client.from('parties').upsert(payload).select().single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: input.id ? 'update' : 'create',
      entity_type: 'party',
      entity_id: (data as Party).id,
      before_data: null,
      after_data: payload as Record<string, unknown>,
    });
    return data as Party;
  }

  async upsertSchedule(
    orgId: string,
    actorId: string,
    input: Partial<PaymentSchedule> & { party_id: string; expected_amount: number },
  ): Promise<PaymentSchedule> {
    const payload = {
      ...input,
      org_id: orgId,
      remaining_amount: input.remaining_amount ?? input.expected_amount,
    };
    const { data, error } = await this.client
      .from('payment_schedules')
      .upsert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: input.id ? 'update' : 'create',
      entity_type: 'payment_schedule',
      entity_id: (data as PaymentSchedule).id,
      before_data: null,
      after_data: payload as Record<string, unknown>,
    });
    return data as PaymentSchedule;
  }

  async updateScheduleStatus(
    orgId: string,
    scheduleId: string,
    patch: Partial<Pick<PaymentSchedule, 'status' | 'last_reminded_at' | 'remaining_amount'>>,
  ): Promise<PaymentSchedule> {
    const { data, error } = await this.client
      .from('payment_schedules')
      .update(patch)
      .eq('id', scheduleId)
      .eq('org_id', orgId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as PaymentSchedule;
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
    const { data: prof, error } = await this.client
      .from('profiles')
      .upsert({
        id: input.id,
        org_id: orgId,
        full_name: input.full_name,
        phone: input.phone ?? null,
        role: input.role,
        is_active: input.is_active ?? true,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    const profile = prof as Profile;
    let access: UserBusinessAccess[] = [];

    if (input.business_access) {
      await this.client.from('user_business_access').delete().eq('user_id', profile.id);
      if (input.business_access.length > 0) {
        const rows = input.business_access.map((b) => ({ ...b, org_id: orgId, user_id: profile.id }));
        const { data: accData, error: accErr } = await this.client
          .from('user_business_access')
          .insert(rows)
          .select();
        if (accErr) throw new Error(accErr.message);
        access = (accData ?? []) as UserBusinessAccess[];
      }
    }

    await this.appendAuditLog({
      org_id: orgId,
      actor_id: actorId,
      action: input.id ? 'update' : 'create',
      entity_type: 'profile',
      entity_id: profile.id,
      before_data: null,
      after_data: profile as unknown as Record<string, unknown>,
    });

    return { profile, access };
  }

  async commitEntry(input: CommitEntryRequest): Promise<{ entry: LedgerEntry; party_delta: number }> {
    const { data: itemsData } = await this.client
      .from('items')
      .select('*')
      .eq('org_id', input.org_id);
    const itemCatalog = new Map(((itemsData ?? []) as Item[]).map((i) => [i.id, i]));

    const impacts = computeEntryImpacts({
      entryType: input.entry_type,
      amount: input.amount,
      paymentMethod: input.payment_method,
      items: input.items,
      itemCatalog,
      profitOverride: input.profit_override,
    });

    const { data, error } = await this.client.rpc('commit_ledger_entry', {
      p_org_id: input.org_id,
      p_business_id: input.business_id,
      p_party_id: input.party_id ?? null,
      p_schedule_id: input.schedule_id ?? null,
      p_created_by: input.created_by,
      p_entry_type: input.entry_type,
      p_amount: input.amount,
      p_profit_impact: impacts.profitImpact,
      p_payment_method: input.payment_method,
      p_reason_note: input.reason_note ?? null,
      p_source_type: input.source_type ?? 'manual',
      p_receipt_image_url: input.receipt_image_url ?? null,
      p_custom_fields: input.custom_fields ?? {},
      p_items: impacts.stockMovements,
    });
    if (error) throw new Error(error.message);

    const entryId = (data as { entry_id: string }).entry_id;
    const { data: entryRow, error: fetchErr } = await this.client
      .from('ledger_entries')
      .select('*')
      .eq('id', entryId)
      .single();
    if (fetchErr) throw new Error(fetchErr.message);

    return {
      entry: entryRow as LedgerEntry,
      party_delta: impacts.partyBalanceDelta,
    };
  }

  async reverseEntry(
    orgId: string,
    entryId: string,
    actorId: string,
    reason = 'Reversed by admin',
  ): Promise<{ entry: LedgerEntry }> {
    const { error } = await this.client.rpc('reverse_ledger_entry', {
      p_org_id: orgId,
      p_entry_id: entryId,
      p_actor_id: actorId,
      p_reason: reason,
    });
    if (error) throw new Error(error.message);

    const { data: entryRow, error: fetchErr } = await this.client
      .from('ledger_entries')
      .select('*')
      .eq('id', entryId)
      .single();
    if (fetchErr) throw new Error(fetchErr.message);

    return { entry: entryRow as LedgerEntry };
  }

  async appendAuditLog(log: Omit<AuditLog, 'id' | 'created_at'>): Promise<AuditLog> {
    const { data, error } = await this.client.from('audit_logs').insert(log).select().single();
    if (error) throw new Error(error.message);
    return data as AuditLog;
  }
}
