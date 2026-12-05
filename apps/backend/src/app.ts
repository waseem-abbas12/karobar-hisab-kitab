import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  buildDailyReportSummary,
  evaluateScheduleStatus,
  formatDailyWhatsAppFallback,
  formatPaymentReminderMessage,
  type SupportedLanguage,
} from '@karobar/shared';
import { config } from './config.js';
import type { ParseParchiService } from './services/geminiParser.js';
import type { WhatsAppProvider } from './services/whatsapp.js';
import { DEFAULT_ORG_ID, DEFAULT_SUPER_ADMIN_ID } from './store/localStore.js';
import type { DataStore } from './store/types.js';

export interface AppDependencies {
  store: DataStore;
  parser: ParseParchiService;
  whatsapp: WhatsAppProvider;
}

const CommitEntrySchema = z.object({
  org_id: z.string().min(1).default(DEFAULT_ORG_ID),
  business_id: z.string().min(1),
  party_id: z.string().nullable().optional(),
  schedule_id: z.string().nullable().optional(),
  created_by: z.string().min(1).optional(),
  entry_type: z.enum([
    'sale',
    'purchase',
    'expense',
    'khata_receive',
    'khata_give',
    'stock_in',
    'stock_out',
    'adjustment',
  ]),
  amount: z.number().min(0),
  payment_method: z.enum(['cash', 'bank', 'wallet', 'udhaar', 'none']).default('cash'),
  reason_note: z.string().nullable().optional(),
  source_type: z.enum(['manual', 'camera_ai', 'system']).default('manual'),
  receipt_image_url: z.string().nullable().optional(),
  custom_fields: z
    .record(z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .optional(),
  items: z
    .array(
      z.object({
        item_id: z.string().min(1),
        quantity: z.number().positive(),
        unit: z.string().optional(),
        unit_rate: z.number().min(0).optional(),
        direction: z.enum(['in', 'out']).optional(),
        notes: z.string().optional(),
      }),
    )
    .optional(),
  profit_override: z.number().optional(),
});

const ParseParchiSchema = z.object({
  imageBase64: z.string().optional(),
  imageUrl: z.string().url().optional(),
  mimeType: z.string().optional(),
  businessId: z.string().optional(),
  businessCode: z.string().nullable().optional(),
  language: z.enum(['rom_ur', 'ur', 'en']).default('rom_ur'),
});

export function createApp(deps: AppDependencies) {
  const { store, parser, whatsapp } = deps;
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '8mb' }));

  const getActorId = (req: Request): string =>
    String(req.header('x-actor-id') ?? DEFAULT_SUPER_ADMIN_ID);

  const getOrgId = (req: Request): string =>
    String(req.header('x-org-id') ?? req.query.orgId ?? DEFAULT_ORG_ID);

  async function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
    try {
      const actorId = getActorId(req);
      const profile = await store.getProfileById(actorId);
      if (!profile || !profile.is_active || profile.role !== 'super_admin') {
        res.status(403).json({ error: 'Super Admin permission required' });
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  }

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'karobar-backend', timestamp: new Date().toISOString() });
  });

  // Bootstrap all org data for the mobile app
  app.get('/api/bootstrap', async (req, res, next) => {
    try {
      const orgId = getOrgId(req);
      const snapshot = await store.getSnapshot(orgId);
      const actorId = getActorId(req);
      const actor = snapshot.profiles.find((p) => p.id === actorId) ?? snapshot.profiles[0] ?? null;

      // Filter businesses by role/access
      let visibleBusinesses = snapshot.businesses;
      if (actor && actor.role !== 'super_admin') {
        const allowedIds = new Set(
          snapshot.userBusinessAccess
            .filter((a) => a.user_id === actor.id && a.can_view)
            .map((a) => a.business_id),
        );
        visibleBusinesses = snapshot.businesses.filter((b) => allowedIds.has(b.id));
      }

      res.json({
        ...snapshot,
        businesses: visibleBusinesses,
        currentUser: actor,
      });
    } catch (err) {
      next(err);
    }
  });

  // Organization Settings (Super Admin)
  app.patch('/api/organization', requireSuperAdmin, async (req, res, next) => {
    try {
      const schema = z.object({
        name: z.string().min(1).optional(),
        default_language: z.enum(['rom_ur', 'ur', 'en']).optional(),
        currency_symbol: z.string().min(1).max(10).optional(),
        whatsapp_target_phone: z.string().nullable().optional(),
        daily_report_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        morning_alert_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      });
      const patch = schema.parse(req.body);
      const updated = await store.updateOrganization(getOrgId(req), getActorId(req), patch);
      res.json({ organization: updated });
    } catch (err) {
      next(err);
    }
  });

  // Businesses (A-Z Customization: Add / Edit / Archive)
  app.post('/api/businesses', requireSuperAdmin, async (req, res, next) => {
    try {
      const schema = z.object({
        id: z.string().optional(),
        code: z.string().min(1).max(32),
        name_rom_ur: z.string().min(1),
        name_ur: z.string().nullable().optional(),
        name_en: z.string().nullable().optional(),
        module_type: z.enum(['chakki', 'godam', 'merch', 'dukaan', 'custom']).default('custom'),
        sort_order: z.number().int().optional(),
        is_active: z.boolean().optional(),
      });
      const payload = schema.parse(req.body);
      const business = await store.upsertBusiness(getOrgId(req), getActorId(req), payload);
      res.status(201).json({ business });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/businesses/:id/archive', requireSuperAdmin, async (req, res, next) => {
    try {
      const isActive = Boolean(req.body?.is_active ?? false);
      const business = await store.archiveBusiness(
        getOrgId(req),
        getActorId(req),
        String(req.params.id),
        isActive,
      );
      res.json({ business });
    } catch (err) {
      next(err);
    }
  });

  // Items
  app.post('/api/items', async (req, res, next) => {
    try {
      const schema = z.object({
        id: z.string().optional(),
        business_id: z.string().nullable().optional(),
        name_rom_ur: z.string().min(1),
        name_ur: z.string().nullable().optional(),
        name_en: z.string().nullable().optional(),
        default_unit: z.string().min(1).default('kg'),
        cost_price: z.number().min(0).default(0),
        sale_price: z.number().min(0).default(0),
        low_stock_threshold: z.number().min(0).default(0),
        is_active: z.boolean().optional(),
      });
      const payload = schema.parse(req.body);
      const item = await store.upsertItem(getOrgId(req), getActorId(req), payload);
      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/items/:id/archive', requireSuperAdmin, async (req, res, next) => {
    try {
      const item = await store.archiveItem(
        getOrgId(req),
        getActorId(req),
        String(req.params.id),
        Boolean(req.body?.is_active ?? false),
      );
      res.json({ item });
    } catch (err) {
      next(err);
    }
  });

  // Custom Fields (A-Z Schema-Driven UI)
  app.post('/api/custom-fields', requireSuperAdmin, async (req, res, next) => {
    try {
      const schema = z.object({
        id: z.string().optional(),
        business_id: z.string().nullable().optional(),
        applies_to: z.enum(['all', 'transaction', 'inventory', 'party']).default('transaction'),
        field_key: z.string().min(1),
        label_rom_ur: z.string().min(1),
        label_ur: z.string().nullable().optional(),
        label_en: z.string().nullable().optional(),
        field_type: z.enum(['text', 'number', 'select', 'date', 'boolean']).default('text'),
        options_json: z.array(z.string()).default([]),
        is_required: z.boolean().default(false),
        is_active: z.boolean().default(true),
      });
      const payload = schema.parse(req.body);
      const field = await store.upsertCustomField(getOrgId(req), getActorId(req), payload);
      res.status(201).json({ field });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/custom-fields/:id/archive', requireSuperAdmin, async (req, res, next) => {
    try {
      const field = await store.archiveCustomField(
        getOrgId(req),
        getActorId(req),
        String(req.params.id),
        Boolean(req.body?.is_active ?? false),
      );
      res.json({ field });
    } catch (err) {
      next(err);
    }
  });

  // Parties & Schedules
  app.post('/api/parties', async (req, res, next) => {
    try {
      const schema = z.object({
        id: z.string().optional(),
        business_id: z.string().nullable().optional(),
        name: z.string().min(1),
        phone: z.string().nullable().optional(),
        party_type: z.enum(['customer', 'supplier', 'both']).default('both'),
        current_balance: z.number().optional(),
        is_active: z.boolean().optional(),
      });
      const payload = schema.parse(req.body);
      const party = await store.upsertParty(getOrgId(req), getActorId(req), payload);
      res.status(201).json({ party });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/schedules', async (req, res, next) => {
    try {
      const schema = z.object({
        id: z.string().optional(),
        business_id: z.string().nullable().optional(),
        party_id: z.string().min(1),
        direction: z.enum(['receivable', 'payable']).default('receivable'),
        expected_amount: z.number().positive(),
        remaining_amount: z.number().min(0).optional(),
        schedule_type: z.enum(['weekly', 'one_time']).default('weekly'),
        weekday: z
          .enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'])
          .nullable()
          .optional(),
        due_date: z.string().nullable().optional(),
        notes: z.string().nullable().optional(),
      });
      const payload = schema.parse(req.body);
      const schedule = await store.upsertSchedule(getOrgId(req), getActorId(req), payload);
      res.status(201).json({ schedule });
    } catch (err) {
      next(err);
    }
  });

  // Sub-Admin & Team Management
  app.post('/api/team', requireSuperAdmin, async (req, res, next) => {
    try {
      const schema = z.object({
        id: z.string().optional(),
        full_name: z.string().min(1),
        phone: z.string().nullable().optional(),
        role: z.enum(['super_admin', 'sub_admin', 'staff']),
        is_active: z.boolean().optional(),
        business_access: z
          .array(
            z.object({
              business_id: z.string().min(1),
              can_view: z.boolean(),
              can_create: z.boolean(),
              can_scan_ai: z.boolean(),
              can_manage_payments: z.boolean(),
              can_view_profit: z.boolean(),
            }),
          )
          .optional(),
      });
      const payload = schema.parse(req.body);
      const result = await store.upsertTeamMember(getOrgId(req), getActorId(req), payload);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  // 1. POST /api/ai/parse-parchi (Never mutates ledger/stock until confirmed)
  app.post('/api/ai/parse-parchi', async (req, res, next) => {
    try {
      const payload = ParseParchiSchema.parse(req.body);
      const actorId = getActorId(req);
      const orgId = getOrgId(req);

      const result = await parser.parseParchi({
        imageBase64: payload.imageBase64,
        imageUrl: payload.imageUrl,
        mimeType: payload.mimeType,
        businessCode: payload.businessCode ?? null,
        language: payload.language,
      });

      await store.appendAuditLog({
        org_id: orgId,
        actor_id: actorId,
        action: 'ai_scan',
        entity_type: 'parchi_scan',
        entity_id: null,
        before_data: null,
        after_data: {
          provider_mode: result.provider_mode,
          confidence: result.parsed.confidence,
          suggested_business_code: result.parsed.suggested_business_code,
        },
      });

      res.json({
        ...result,
        requires_confirmation: true,
      });
    } catch (err) {
      next(err);
    }
  });

  // 2. POST /api/entries/commit (Atomic ledger + stock + khata + audit commit)
  app.post('/api/entries/commit', async (req, res, next) => {
    try {
      const parsed = CommitEntrySchema.parse(req.body);
      const actorId = parsed.created_by ?? getActorId(req);
      const orgId = parsed.org_id || getOrgId(req);

      const snapshot = await store.getSnapshot(orgId);
      const actor = snapshot.profiles.find((p) => p.id === actorId);
      if (!actor || !actor.is_active) {
        res.status(403).json({ error: 'Inactive or unknown user' });
        return;
      }

      if (actor.role !== 'super_admin') {
        const perm = snapshot.userBusinessAccess.find(
          (a) => a.user_id === actor.id && a.business_id === parsed.business_id,
        );
        if (!perm || !perm.can_create) {
          res.status(403).json({ error: 'User lacks create permission for this business' });
          return;
        }
      }

      const result = await store.commitEntry({
        ...parsed,
        org_id: orgId,
        created_by: actorId,
      });

      res.status(201).json({ ok: true, ...result });
    } catch (err) {
      next(err);
    }
  });

  // Reverse entry safely (no hard delete)
  app.post('/api/entries/:id/reverse', requireSuperAdmin, async (req, res, next) => {
    try {
      const result = await store.reverseEntry(
        getOrgId(req),
        String(req.params.id),
        getActorId(req),
        String(req.body?.reason ?? 'Reversed by Super Admin'),
      );
      res.json({ ok: true, ...result });
    } catch (err) {
      next(err);
    }
  });

  // 3. POST /api/payments/check-due-and-late
  app.post('/api/payments/check-due-and-late', async (req, res, next) => {
    try {
      const orgId = getOrgId(req);
      const referenceDate = String(
        req.body?.referenceDate ?? new Date().toISOString().slice(0, 10),
      );
      const language = (req.body?.language ?? 'rom_ur') as SupportedLanguage;
      const snapshot = await store.getSnapshot(orgId);

      const partyMap = new Map(snapshot.parties.map((p) => [p.id, p]));
      const bizMap = new Map(snapshot.businesses.map((b) => [b.id, b]));

      const evaluated = [];
      for (const sched of snapshot.schedules) {
        const ev = evaluateScheduleStatus(
          sched,
          referenceDate,
          partyMap.get(sched.party_id),
          sched.business_id ? bizMap.get(sched.business_id) : null,
          language,
        );
        if (ev.computed_status !== sched.status && sched.status !== 'paid') {
          await store.updateScheduleStatus(orgId, sched.id, { status: ev.computed_status });
        }
        if (ev.remaining_amount > 0 && ev.computed_status !== 'paid') {
          evaluated.push(ev);
        }
      }

      const dueToday = evaluated.filter((s) => s.is_due_today);
      const overdue = evaluated
        .filter((s) => s.is_overdue)
        .sort((a, b) => b.days_late - a.days_late);

      res.json({
        reference_date: referenceDate,
        due_today: dueToday,
        overdue,
        all_open: evaluated,
      });
    } catch (err) {
      next(err);
    }
  });

  // 4. POST /api/payments/send-reminder
  app.post('/api/payments/send-reminder', async (req, res, next) => {
    try {
      const schema = z.object({
        schedule_id: z.string().min(1),
        language: z.enum(['rom_ur', 'ur', 'en']).optional(),
        reference_date: z.string().optional(),
      });
      const { schedule_id, language, reference_date } = schema.parse(req.body);
      const orgId = getOrgId(req);
      const actorId = getActorId(req);
      const snapshot = await store.getSnapshot(orgId);

      const sched = snapshot.schedules.find((s) => s.id === schedule_id);
      if (!sched) {
        res.status(404).json({ error: 'Payment schedule not found' });
        return;
      }

      const party = snapshot.parties.find((p) => p.id === sched.party_id);
      const biz = sched.business_id
        ? snapshot.businesses.find((b) => b.id === sched.business_id) ?? null
        : null;
      const lang = language ?? snapshot.organization.default_language;

      const evaluated = evaluateScheduleStatus(
        sched,
        reference_date ?? new Date().toISOString().slice(0, 10),
        party,
        biz,
        lang,
      );

      const message = formatPaymentReminderMessage({
        language: lang,
        currencySymbol: snapshot.organization.currency_symbol,
        schedule: evaluated,
        orgName: snapshot.organization.name,
      });

      const targetPhone = party?.phone || snapshot.organization.whatsapp_target_phone || '';
      if (!targetPhone) {
        res.status(400).json({ error: 'Party phone number missing' });
        return;
      }

      const delivery = await whatsapp.sendTextMessage(targetPhone, message);
      const nowIso = new Date().toISOString();
      await store.updateScheduleStatus(orgId, sched.id, { last_reminded_at: nowIso });
      await store.appendAuditLog({
        org_id: orgId,
        actor_id: actorId,
        action: 'whatsapp_sent',
        entity_type: 'payment_schedule',
        entity_id: sched.id,
        before_data: null,
        after_data: { to_phone: delivery.to_phone, provider: delivery.provider },
      });

      res.json({ ok: true, delivery, message });
    } catch (err) {
      next(err);
    }
  });

  // 5. POST /api/reports/daily-whatsapp
  app.post('/api/reports/daily-whatsapp', async (req, res, next) => {
    try {
      const orgId = getOrgId(req);
      const actorId = getActorId(req);
      const snapshot = await store.getSnapshot(orgId);
      const reportDate = String(req.body?.reportDate ?? new Date().toISOString().slice(0, 10));
      const language = (req.body?.language ??
        snapshot.organization.default_language) as SupportedLanguage;
      const dryRun = Boolean(req.body?.dryRun ?? false);

      const summary = buildDailyReportSummary({
        organization: snapshot.organization,
        reportDate,
        language,
        businesses: snapshot.businesses,
        profiles: snapshot.profiles,
        entries: snapshot.entries,
        items: snapshot.items,
        stockBalances: snapshot.stockBalances,
        parties: snapshot.parties,
        schedules: snapshot.schedules,
      });

      const aiMessage = parser.formatDailyReportWithAI
        ? await parser.formatDailyReportWithAI({ summaryJson: summary, language })
        : null;
      const message = aiMessage ?? formatDailyWhatsAppFallback(summary);

      const targetPhone =
        req.body?.targetPhone ??
        snapshot.organization.whatsapp_target_phone ??
        config.superAdminWhatsappPhone;

      const delivery = dryRun
        ? null
        : await whatsapp.sendTextMessage(String(targetPhone), message);

      if (delivery) {
        await store.appendAuditLog({
          org_id: orgId,
          actor_id: actorId,
          action: 'whatsapp_sent',
          entity_type: 'daily_report',
          entity_id: null,
          before_data: null,
          after_data: {
            report_date: reportDate,
            to_phone: delivery.to_phone,
            provider: delivery.provider,
          },
        });
      }

      res.json({ ok: true, summary, message, delivery });
    } catch (err) {
      next(err);
    }
  });

  // Serve built Expo Web client if present (single-server deployment)
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const publicDir = path.resolve(__dirname, '../public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
    app.get(/^(?!\/api\/|\/health$).*/, (_req, res) => {
      res.sendFile(path.join(publicDir, 'index.html'));
    });
  }

  // Error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', issues: err.issues });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Internal server error';
    res.status(400).json({ error: msg });
  });

  return app;
}
