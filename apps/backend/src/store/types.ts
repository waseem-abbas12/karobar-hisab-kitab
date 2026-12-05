import type {
  AuditLog,
  Business,
  CommitEntryRequest,
  CustomFieldDefinition,
  Item,
  LedgerEntry,
  Organization,
  Party,
  PaymentSchedule,
  Profile,
  StockBalance,
  StockMovement,
  UserBusinessAccess,
} from '@karobar/shared';

export interface OrgSnapshot {
  organization: Organization;
  businesses: Business[];
  profiles: Profile[];
  userBusinessAccess: UserBusinessAccess[];
  customFields: CustomFieldDefinition[];
  items: Item[];
  stockBalances: StockBalance[];
  parties: Party[];
  schedules: PaymentSchedule[];
  entries: LedgerEntry[];
  stockMovements: StockMovement[];
  auditLogs: AuditLog[];
}

export interface DataStore {
  getSnapshot(orgId: string): Promise<OrgSnapshot>;
  getProfileById(userId: string): Promise<Profile | null>;

  updateOrganization(
    orgId: string,
    actorId: string,
    patch: Partial<Organization>,
  ): Promise<Organization>;

  upsertBusiness(
    orgId: string,
    actorId: string,
    input: Partial<Business> & { code: string; name_rom_ur: string },
  ): Promise<Business>;

  archiveBusiness(orgId: string, actorId: string, businessId: string, isActive: boolean): Promise<Business>;

  upsertItem(
    orgId: string,
    actorId: string,
    input: Partial<Item> & { name_rom_ur: string },
  ): Promise<Item>;

  archiveItem(orgId: string, actorId: string, itemId: string, isActive: boolean): Promise<Item>;

  upsertCustomField(
    orgId: string,
    actorId: string,
    input: Partial<CustomFieldDefinition> & { field_key: string; label_rom_ur: string },
  ): Promise<CustomFieldDefinition>;

  archiveCustomField(orgId: string, actorId: string, fieldId: string, isActive: boolean): Promise<CustomFieldDefinition>;

  upsertParty(
    orgId: string,
    actorId: string,
    input: Partial<Party> & { name: string },
  ): Promise<Party>;

  upsertSchedule(
    orgId: string,
    actorId: string,
    input: Partial<PaymentSchedule> & { party_id: string; expected_amount: number },
  ): Promise<PaymentSchedule>;

  updateScheduleStatus(
    orgId: string,
    scheduleId: string,
    patch: Partial<Pick<PaymentSchedule, 'status' | 'last_reminded_at' | 'remaining_amount'>>,
  ): Promise<PaymentSchedule>;

  upsertTeamMember(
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
  ): Promise<{ profile: Profile; access: UserBusinessAccess[] }>;

  commitEntry(input: CommitEntryRequest): Promise<{
    entry: LedgerEntry;
    party_delta: number;
  }>;

  reverseEntry(
    orgId: string,
    entryId: string,
    actorId: string,
    reason?: string,
  ): Promise<{ entry: LedgerEntry }>;

  appendAuditLog(log: Omit<AuditLog, 'id' | 'created_at'>): Promise<AuditLog>;
}
