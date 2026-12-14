import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../server.ts';

async function startTestServer() {
  const tempDb = path.join(os.tmpdir(), `mw-test-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`);
  process.env.MW_DB_PATH = tempDb;
  process.env.SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';
  process.env.ADMIN_EMAIL = 'owner@example.test';
  process.env.ADMIN_PASSCODE = 'StrongPass!2026';
  process.env.APP_URL = 'https://mw.example.test';
  delete process.env.GH_CONTENT_TOKEN;
  const server = http.createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Failed to bind test server');
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      for (const key of ['MW_DB_PATH','SESSION_SECRET','ADMIN_EMAIL','ADMIN_PASSCODE','GH_CONTENT_TOKEN','APP_URL']) delete process.env[key];
      for (const suffix of ['', '-wal', '-shm']) fs.rmSync(`${tempDb}${suffix}`, { force: true });
    },
  };
}

test('public enquiries are not persisted and admin content APIs are protected', async () => {
  const srv = await startTestServer();
  try {
    const robots = await fetch(`${srv.baseUrl}/robots.txt`);
    assert.equal(robots.status, 200);
    assert.match(await robots.text(), /Sitemap: https:\/\/mw\.example\.test\/sitemap\.xml/);

    const sitemap = await fetch(`${srv.baseUrl}/sitemap.xml`);
    assert.equal(sitemap.status, 200);
    const sitemapXml = await sitemap.text();
    assert.match(sitemapXml, /https:\/\/mw\.example\.test\//);
    assert.match(sitemapXml, /https:\/\/mw\.example\.test\/privacy/);

    const status = await fetch(`${srv.baseUrl}/api/admin/auth-status`);
    assert.equal(status.status, 200);
    assert.deepEqual(await status.json(), { setupRequired: false, envConfigured: true });

    const badLogin = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:'owner@example.test',password:'wrong'}),
    });
    assert.equal(badLogin.status,401);

    const login = await fetch(`${srv.baseUrl}/api/admin/login`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:'owner@example.test',password:'StrongPass!2026'}),
    });
    assert.equal(login.status,200);
    const {token} = await login.json() as {token:string};
    assert.ok(token);

    const protectedRead = await fetch(`${srv.baseUrl}/api/admin/content/projects`);
    assert.equal(protectedRead.status,404); // No public admin read route exists.

    const protectedWrite = await fetch(`${srv.baseUrl}/api/admin/content/projects`, {
      method:'PUT', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({projects:[]}),
    });
    assert.equal(protectedWrite.status,401);

    const saveWithoutGithubSecret = await fetch(`${srv.baseUrl}/api/admin/content/projects`, {
      method:'PUT', headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
      body:JSON.stringify({projects:[]}),
    });
    assert.equal(saveWithoutGithubSecret.status,503);

    const uploadWithoutAuth = await fetch(`${srv.baseUrl}/api/admin/upload/projects`, {
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({filename:'test',mimeType:'image/png',data:'aGVsbG8='}),
    });
    assert.equal(uploadWithoutAuth.status,401);

    const uploadWithoutGithubSecret = await fetch(`${srv.baseUrl}/api/admin/upload/projects`, {
      method:'POST',
      headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
      body:JSON.stringify({filename:'test-upload',mimeType:'image/png',data:'iVBORw0KGgo='}),
    });
    assert.equal(uploadWithoutGithubSecret.status,503);

    const invalidImagePath = await fetch(`${srv.baseUrl}/api/admin/content/projects`, {
      method:'PUT',
      headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
      body:JSON.stringify({projects:[{id:'project-1',title:'اختبار',images:['https://example.com/image.png']}]}),
    });
    assert.equal(invalidImagePath.status,400);

    const settingsWithoutGithubSecret = await fetch(`${srv.baseUrl}/api/admin/settings`, {
      method:'PUT',
      headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
      body:JSON.stringify({companyName:'اختبار'}),
    });
    assert.equal(settingsWithoutGithubSecret.status,503);

    const validButDisabledRequest = await fetch(`${srv.baseUrl}/api/submit-request`, {
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({fullName:'Test Client',phone:'0509988776'}),
    });
    assert.equal(validButDisabledRequest.status,410);
    const disabledBody = await validButDisabledRequest.json() as {error:string};
    assert.match(disabledBody.error,/لا تُحفظ الطلبات/);
  } finally {
    await srv.close();
  }
});
