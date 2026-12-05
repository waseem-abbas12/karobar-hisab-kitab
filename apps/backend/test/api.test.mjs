import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../dist/app.js';
import { LocalPilotStore, DEFAULT_SUPER_ADMIN_ID } from '../dist/store/localStore.js';
import { SandboxWhatsAppProvider } from '../dist/services/whatsapp.js';

function startTestServer() {
  const store = new LocalPilotStore({ filePath: null });
  const mockParser = {
    async parseParchi() {
      return {
        provider_mode: 'pilot_fallback',
        parsed: {
          suggested_business_code: 'chakki',
          suggested_entry_type: 'sale',
          party_name: 'Bilal Traders',
          amount: 13000,
          payment_method: 'udhaar',
          items: [{ name: 'Chakki Atta', qty: 100, unit: 'kg', rate: 130, amount: 13000 }],
          reason_note: '100kg atta udhaar sale parchi',
          confidence: 0.92,
        },
      };
    },
  };

  const app = createApp({
    store,
    parser: mockParser,
    whatsapp: new SandboxWhatsAppProvider(),
  });

  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

async function reqJson(baseUrl, path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Full end-to-end backend operations: RBAC, Parchi AI gate, Atomic Commit/Reverse, Reminders, Daily Report', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // 1. Bootstrap & verify 4 starter businesses
    const boot = await reqJson(baseUrl, '/api/bootstrap');
    assert.equal(boot.status, 200);
    assert.equal(boot.data.businesses.length, 4);

    // 2. Staff cannot create a 5th business (403)
    const staffId = '33333333-3333-3333-3333-333333333303';
    const forbidden = await reqJson(baseUrl, '/api/businesses', {
      method: 'POST',
      headers: { 'x-actor-id': staffId },
      body: { code: 'transport', name_rom_ur: 'Transport / Delivery' },
    });
    assert.equal(forbidden.status, 403);

    // 3. Super Admin can add 5th business + custom field
    const addedBiz = await reqJson(baseUrl, '/api/businesses', {
      method: 'POST',
      headers: { 'x-actor-id': DEFAULT_SUPER_ADMIN_ID },
      body: { code: 'transport', name_rom_ur: 'Transport / Delivery', module_type: 'custom' },
    });
    assert.equal(addedBiz.status, 201);
    assert.equal(addedBiz.data.business.code, 'transport');

    // 4. Parse parchi never mutates DB before human confirm
    const parchi = await reqJson(baseUrl, '/api/ai/parse-parchi', {
      method: 'POST',
      body: {
        imageBase64: Buffer.from('fake-jpeg-bytes').toString('base64'),
        mimeType: 'image/jpeg',
        language: 'rom_ur',
      },
    });
    assert.equal(parchi.status, 200);
    assert.equal(parchi.data.requires_confirmation, true);
    assert.equal(parchi.data.parsed.amount, 13000);

    const bootBeforeCommit = await reqJson(baseUrl, '/api/bootstrap');
    const bilalBefore = bootBeforeCommit.data.parties.find((p) => p.name === 'Bilal Traders');
    assert.equal(bilalBefore.current_balance, 45000);

    // 5. Commit confirmed udhaar sale -> updates stock (-100kg) & Bilal balance (+13000 = 58000)
    const chakkiId = '22222222-2222-2222-2222-222222222201';
    const attaItemId = '44444444-4444-4444-4444-444444444402';
    const committed = await reqJson(baseUrl, '/api/entries/commit', {
      method: 'POST',
      headers: { 'x-actor-id': DEFAULT_SUPER_ADMIN_ID },
      body: {
        business_id: chakkiId,
        party_id: bilalBefore.id,
        entry_type: 'sale',
        amount: 13000,
        payment_method: 'udhaar',
        reason_note: parchi.data.parsed.reason_note,
        source_type: 'camera_ai',
        items: [{ item_id: attaItemId, quantity: 100 }],
      },
    });
    assert.equal(committed.status, 201);
    assert.equal(committed.data.party_delta, 13000);

    const bootAfterCommit = await reqJson(baseUrl, '/api/bootstrap');
    const bilalAfter = bootAfterCommit.data.parties.find((p) => p.id === bilalBefore.id);
    const attaBalAfter = bootAfterCommit.data.stockBalances.find((s) => s.item_id === attaItemId);
    assert.equal(bilalAfter.current_balance, 58000);
    assert.equal(attaBalAfter.quantity, 550); // 650 - 100

    // 6. Reverse entry restores stock (650) & Bilal balance (45000) without deleting row
    const reversed = await reqJson(
      baseUrl,
      `/api/entries/${committed.data.entry.id}/reverse`,
      {
        method: 'POST',
        headers: { 'x-actor-id': DEFAULT_SUPER_ADMIN_ID },
        body: { reason: 'Test reversal' },
      },
    );
    assert.equal(reversed.status, 200);
    assert.equal(reversed.data.entry.is_reversed, true);

    const bootAfterReverse = await reqJson(baseUrl, '/api/bootstrap');
    const bilalReversed = bootAfterReverse.data.parties.find((p) => p.id === bilalBefore.id);
    const attaBalReversed = bootAfterReverse.data.stockBalances.find(
      (s) => s.item_id === attaItemId,
    );
    assert.equal(bilalReversed.current_balance, 45000);
    assert.equal(attaBalReversed.quantity, 650);

    // 7. Check due and late payments + send reminder
    const check = await reqJson(baseUrl, '/api/payments/check-due-and-late', {
      method: 'POST',
      body: { referenceDate: new Date().toISOString().slice(0, 10), language: 'rom_ur' },
    });
    assert.equal(check.status, 200);
    assert.ok(check.data.overdue.length >= 1);

    const overdueId = check.data.overdue[0].id;
    const reminder = await reqJson(baseUrl, '/api/payments/send-reminder', {
      method: 'POST',
      body: { schedule_id: overdueId, language: 'rom_ur' },
    });
    assert.equal(reminder.status, 200);
    assert.equal(reminder.data.delivery.delivered, true);
    assert.match(reminder.data.message, /Bilal Traders/);

    // 8. Daily WhatsApp report per business & per team
    const report = await reqJson(baseUrl, '/api/reports/daily-whatsapp', {
      method: 'POST',
      body: { reportDate: new Date().toISOString().slice(0, 10), language: 'rom_ur' },
    });
    assert.equal(report.status, 200);
    assert.equal(report.data.delivery.delivered, true);
    assert.ok(report.data.summary.businesses.length >= 4);
    assert.ok(report.data.summary.team.length >= 1);
  } finally {
    server.close();
  }
});
