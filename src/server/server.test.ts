import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../server.ts';
import { SERVICES } from '../shared/contracting.ts';

async function startTestServer() {
  const tempDb = path.join(os.tmpdir(), `mw-test-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`);
  process.env.MW_DB_PATH = tempDb;
  process.env.SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind test server');
  }
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      delete process.env.MW_DB_PATH;
      delete process.env.SESSION_SECRET;
      for (const suffix of ['', '-wal', '-shm']) {
        fs.rmSync(`${tempDb}${suffix}`, { force: true });
      }
    },
  };
}

test('API security, idempotency, admin RBAC, activity log, and CSV export', async () => {
  const srv = await startTestServer();
  try {
    // 0. Initial admin setup is closed without a deployment secret and protected when enabled.
    delete process.env.ADMIN_SETUP_TOKEN;
    const closedSetup = await fetch(`${srv.baseUrl}/api/admin/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@mwcontracting.sa', password: 'StrongPass!2026' }),
    });
    assert.equal(closedSetup.status, 503);

    process.env.ADMIN_SETUP_TOKEN = 'test-admin-setup-token-with-at-least-32-characters';
    const rejectedSetup = await fetch(`${srv.baseUrl}/api/admin/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@mwcontracting.sa', password: 'StrongPass!2026', setupToken: 'wrong-token' }),
    });
    assert.equal(rejectedSetup.status, 403);

    const firstAdminSetup = await fetch(`${srv.baseUrl}/api/admin/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'owner@mwcontracting.sa',
        password: 'StrongPass!2026',
        setupToken: process.env.ADMIN_SETUP_TOKEN,
      }),
    });
    assert.equal(firstAdminSetup.status, 201);

    const repeatedSetup = await fetch(`${srv.baseUrl}/api/admin/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'second@mwcontracting.sa',
        password: 'StrongPass!2026',
        setupToken: process.env.ADMIN_SETUP_TOKEN,
      }),
    });
    assert.equal(repeatedSetup.status, 409);
    delete process.env.ADMIN_SETUP_TOKEN;

    // 1. Visitor cannot read admin requests without auth
    const unauthRes = await fetch(`${srv.baseUrl}/api/admin/requests`);
    assert.equal(unauthRes.status, 401);

    // 2. Invalid quote submission is rejected
    const badRes = await fetch(`${srv.baseUrl}/api/submit-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: '   ',
        phone: '123',
        service: 'غير موجودة',
        city: '',
        district: '',
        privacyAccepted: false,
      }),
    });
    assert.equal(badRes.status, 400);

    // 3. Valid quote submission creates MW-XXXXXXXX and idempotency prevents duplicate
    const idemKey = `test-idem-${Date.now()}`;
    const validPayload = {
      fullName: '=CMD("calc") شركة اختبار',
      phone: '0509988776',
      service: SERVICES[0],
      city: 'الرياض',
      district: 'الياسمين',
      projectType: 'تجاري',
      details: 'اختبار تكامل الخادم',
      privacyAccepted: true,
    };

    const firstSubmit = await fetch(`${srv.baseUrl}/api/submit-request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify(validPayload),
    });
    assert.equal(firstSubmit.status, 201);
    const firstJson = (await firstSubmit.json()) as { ok: boolean; requestNumber: string; deduplicated: boolean };
    assert.equal(firstJson.ok, true);
    assert.match(firstJson.requestNumber, /^MW-[A-F0-9]{8}$/);
    assert.equal(firstJson.deduplicated, false);

    const retrySubmit = await fetch(`${srv.baseUrl}/api/submit-request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify(validPayload),
    });
    assert.equal(retrySubmit.status, 200);
    const retryJson = (await retrySubmit.json()) as { ok: boolean; requestNumber: string; deduplicated: boolean };
    assert.equal(retryJson.requestNumber, firstJson.requestNumber);
    assert.equal(retryJson.deduplicated, true);

    // 4. Verify CSV neutralization works via export when authenticated via env passcode
    process.env.ADMIN_EMAIL = 'test-admin@mwcontracting.sa';
    process.env.ADMIN_PASSCODE = 'StrongPass!2026';

    const badLogin = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test-admin@mwcontracting.sa', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    const loginRes = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test-admin@mwcontracting.sa', password: 'StrongPass!2026' }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = (await loginRes.json()) as { token: string };
    assert.ok(token);

    // 5. Search for created request
    const listRes = await fetch(
      `${srv.baseUrl}/api/admin/requests?search=${encodeURIComponent(firstJson.requestNumber)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as {
      items: Array<{ id: string; request_number: string; status: string }>;
      total: number;
    };
    assert.equal(listJson.total, 1);
    const createdId = listJson.items[0]!.id;

    // 6. Update status + notes and confirm activity log
    const patchRes = await fetch(`${srv.baseUrl}/api/admin/requests/${createdId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status: 'reviewed',
        adminNotes: 'ملاحظة داخلية سرية',
      }),
    });
    assert.equal(patchRes.status, 200);
    const patchJson = (await patchRes.json()) as {
      request: { status: string; admin_notes: string };
      activity: Array<{ action_type: string; new_status: string | null }>;
    };
    assert.equal(patchJson.request.status, 'reviewed');
    assert.equal(patchJson.request.admin_notes, 'ملاحظة داخلية سرية');
    assert.ok(patchJson.activity.some((a) => a.action_type === 'status_updated' && a.new_status === 'reviewed'));

    // 7. CSV export guards against formula injection
    const csvRes = await fetch(
      `${srv.baseUrl}/api/admin/export?search=${encodeURIComponent(firstJson.requestNumber)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes(`"'=CMD(""calc"") شركة اختبار"`));
  } finally {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSCODE;
    delete process.env.ADMIN_SETUP_TOKEN;
    await srv.close();
  }
});
