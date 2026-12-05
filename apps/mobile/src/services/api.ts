import type {
  AuditLog,
  Business,
  CommitEntryRequest,
  CustomFieldDefinition,
  DailyReportSummary,
  EvaluatedSchedule,
  Item,
  LedgerEntry,
  Organization,
  ParsedParchiResult,
  Party,
  PaymentSchedule,
  Profile,
  StockBalance,
  StockMovement,
  SupportedLanguage,
  UserBusinessAccess,
} from '@karobar/shared';

export interface BootstrapPayload {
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
  currentUser: Profile | null;
}

const webOrigin = (
  globalThis as { window?: { location?: { origin?: string } } }
).window?.location?.origin;

const DEFAULT_API_BASE =
  process.env.EXPO_PUBLIC_API_BASE_URL || webOrigin || 'http://localhost:4000';

export class ApiClient {
  private baseUrl: string;
  private actorId: string;
  private orgId: string;

  constructor(options?: { baseUrl?: string; actorId?: string; orgId?: string }) {
    this.baseUrl = options?.baseUrl ?? DEFAULT_API_BASE;
    this.actorId = options?.actorId ?? '33333333-3333-3333-3333-333333333301';
    this.orgId = options?.orgId ?? '11111111-1111-1111-1111-111111111111';
  }

  setActorId(actorId: string) {
    this.actorId = actorId;
  }

  setBaseUrl(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'x-actor-id': this.actorId,
        'x-org-id': this.orgId,
        ...(init?.headers ?? {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `Request failed (${res.status})`);
    }
    return data as T;
  }

  bootstrap(): Promise<BootstrapPayload> {
    return this.request<BootstrapPayload>('/api/bootstrap');
  }

  updateOrganization(patch: Partial<Organization>): Promise<{ organization: Organization }> {
    return this.request('/api/organization', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  upsertBusiness(
    input: Partial<Business> & { code: string; name_rom_ur: string },
  ): Promise<{ business: Business }> {
    return this.request('/api/businesses', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  archiveBusiness(id: string, is_active: boolean): Promise<{ business: Business }> {
    return this.request(`/api/businesses/${id}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active }),
    });
  }

  upsertItem(input: Partial<Item> & { name_rom_ur: string }): Promise<{ item: Item }> {
    return this.request('/api/items', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  archiveItem(id: string, is_active: boolean): Promise<{ item: Item }> {
    return this.request(`/api/items/${id}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active }),
    });
  }

  upsertCustomField(
    input: Partial<CustomFieldDefinition> & { field_key: string; label_rom_ur: string },
  ): Promise<{ field: CustomFieldDefinition }> {
    return this.request('/api/custom-fields', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  archiveCustomField(id: string, is_active: boolean): Promise<{ field: CustomFieldDefinition }> {
    return this.request(`/api/custom-fields/${id}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active }),
    });
  }

  upsertParty(input: Partial<Party> & { name: string }): Promise<{ party: Party }> {
    return this.request('/api/parties', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  upsertSchedule(
    input: Partial<PaymentSchedule> & { party_id: string; expected_amount: number },
  ): Promise<{ schedule: PaymentSchedule }> {
    return this.request('/api/schedules', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  upsertTeamMember(input: {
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
  }): Promise<{ profile: Profile; access: UserBusinessAccess[] }> {
    return this.request('/api/team', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  parseParchi(input: {
    imageBase64: string;
    mimeType?: string;
    businessCode?: string | null;
    language: SupportedLanguage;
  }): Promise<{
    parsed: ParsedParchiResult;
    provider_mode: 'gemini_live' | 'pilot_fallback';
    requires_confirmation: boolean;
  }> {
    return this.request('/api/ai/parse-parchi', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  commitEntry(
    input: CommitEntryRequest,
  ): Promise<{ ok: boolean; entry: LedgerEntry; party_delta: number }> {
    return this.request('/api/entries/commit', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  reverseEntry(entryId: string, reason: string): Promise<{ ok: boolean; entry: LedgerEntry }> {
    return this.request(`/api/entries/${entryId}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  checkDueAndLate(language: SupportedLanguage): Promise<{
    reference_date: string;
    due_today: EvaluatedSchedule[];
    overdue: EvaluatedSchedule[];
    all_open: EvaluatedSchedule[];
  }> {
    return this.request('/api/payments/check-due-and-late', {
      method: 'POST',
      body: JSON.stringify({ language }),
    });
  }

  sendReminder(
    schedule_id: string,
    language: SupportedLanguage,
  ): Promise<{
    ok: boolean;
    message: string;
    delivery: { wa_me_link: string; provider: string; to_phone: string };
  }> {
    return this.request('/api/payments/send-reminder', {
      method: 'POST',
      body: JSON.stringify({ schedule_id, language }),
    });
  }

  sendDailyWhatsAppReport(
    language: SupportedLanguage,
    dryRun = false,
  ): Promise<{
    ok: boolean;
    summary: DailyReportSummary;
    message: string;
    delivery: { wa_me_link: string; provider: string; to_phone: string } | null;
  }> {
    return this.request('/api/reports/daily-whatsapp', {
      method: 'POST',
      body: JSON.stringify({ language, dryRun }),
    });
  }
}

export const apiClient = new ApiClient();
