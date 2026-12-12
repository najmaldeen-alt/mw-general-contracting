import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  assertAuthEnvironment,
  authenticateAdmin,
  claimInitialAdmin,
  getAuthStatus,
  requireAdmin,
  signAdminToken,
  updateAdminPassword,
  verifyInitialAdminSetupToken,
  type AdminRequest,
} from './src/server/auth.ts';
import {
  createJsonBackupSnapshot,
  createQuoteRequestWithIdempotency,
  getAdminRequestById,
  getDb,
  listAllRequestsForExport,
  queryAdminRequests,
  updateAdminRequest,
} from './src/server/db.ts';
import { STATUS_LABELS } from './src/shared/contracting.ts';
import { readCompanyContent, writeCompanyContent, readSiteCollections, writeSiteCollection, uploadSiteImage } from './src/server/github-content.ts';
import { isValidStatus, sanitizeCsvCell, validateQuotePayload } from './src/shared/validation.ts';

interface RateBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateBucket>();

  return (ip: string): { allowed: boolean; retryAfterSec: number } => {
    const now = Date.now();
    // Periodically clean stale entries
    if (buckets.size > 500) {
      for (const [key, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(key);
      }
    }
    const existing = buckets.get(ip);
    if (!existing || existing.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfterSec: 0 };
    }
    if (existing.count >= maxRequests) {
      return {
        allowed: false,
        retryAfterSec: Math.max(Math.ceil((existing.resetAt - now) / 1000), 1),
      };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  };
}

function getClientIp(req: express.Request): string {
  // Express derives req.ip using the configured trusted-proxy chain.
  // Never trust a client-supplied X-Forwarded-For value directly.
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function createApp() {
  // Initialize SQLite database schema on startup
  getDb();

  const app = express();
  const trustProxySetting = process.env.TRUST_PROXY?.trim();
  app.set(
    'trust proxy',
    trustProxySetting === 'false'
      ? false
      : trustProxySetting && /^\\d+$/.test(trustProxySetting)
        ? Number(trustProxySetting)
        : 1,
  );
  app.disable('x-powered-by');

  app.use(express.json({ limit: '7mb' }));

  const submitLimiter = createRateLimiter(12, 10 * 60 * 1000);
  const loginLimiter = createRateLimiter(15, 15 * 60 * 1000);
  const setupLimiter = createRateLimiter(5, 60 * 60 * 1000);

  // Public site configuration (never leaks admin emails or secrets)
  app.get('/api/public/config', async (_req, res) => {
    try {
      const company = await readCompanyContent();
      const { headOfficeAddress: _privateAddress, ...config } = company;
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      res.json({ config });
    } catch {
      res.status(503).json({ error: 'تعذر تحميل بيانات المؤسسة حالياً.' });
    }
  });

  app.get('/api/public/content', async (_req, res) => {
    try {
      const content = await readSiteCollections();
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      res.json(content);
    } catch {
      res.status(503).json({ error: 'تعذر تحميل محتوى الأعمال والإعلانات.' });
    }
  });

  app.put('/api/admin/content/:kind', requireAdmin, async (req: AdminRequest, res) => {
    const kind = req.params.kind;
    if (kind !== 'projects' && kind !== 'advertisements') {
      res.status(404).json({ error: 'قسم المحتوى غير معروف.' });
      return;
    }
    try {
      const content = await writeSiteCollection(kind, req.body ?? {});
      res.json({ content });
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      const status = code === 'INVALID_CONTENT_COLLECTION' || code.startsWith('INVALID_') ? 400
        : code === 'GITHUB_CONTENT_CONFLICT' ? 409 : code === 'GITHUB_CONTENT_TOKEN_MISSING' ? 503 : 502;
      res.status(status).json({ error: status === 400 ? 'بيانات المحتوى أو مسارات الصور غير صالحة.' : status === 409 ? 'تغير الملف بالتزامن؛ أعد تحميله.' : 'تعذر حفظ المحتوى في GitHub.' });
    }
  });

  app.post('/api/admin/upload/:kind', requireAdmin, async (req: AdminRequest, res) => {
    const kind = req.params.kind;
    if (kind !== 'company' && kind !== 'projects' && kind !== 'advertisements') {
      res.status(404).json({ error: 'مجلد الصور غير معروف.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (typeof body.filename !== 'string' || typeof body.mimeType !== 'string' || typeof body.data !== 'string') {
      res.status(400).json({ error: 'بيانات الصورة غير مكتملة.' });
      return;
    }
    try {
      const imagePath = await uploadSiteImage(kind, body.filename, body.mimeType, body.data);
      res.status(201).json({ path: imagePath });
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      const status = code === 'IMAGE_TOO_LARGE' ? 413 : code === 'INVALID_IMAGE' ? 400 : code === 'GITHUB_CONTENT_TOKEN_MISSING' ? 503 : 502;
      res.status(status).json({ error: status === 413 ? 'حجم الصورة يتجاوز 5 ميجابايت.' : status === 400 ? 'صيغة الصورة أو اسمها غير صالح.' : 'تعذر رفع الصورة إلى GitHub.' });
    }
  });

  // Public quote request submission endpoint (Server-side validation + idempotency + rate limit + honeypot)
  app.post('/api/submit-request', (req, res) => {
    const ip = getClientIp(req);
    const rate = submitLimiter(ip);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: 'تم تجاوز الحد المسموح من المحاولات مؤقتاً. يرجى المحاولة بعد قليل.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const validation = validateQuotePayload({
      fullName: typeof body.fullName === 'string' ? body.fullName : '',
      phone: typeof body.phone === 'string' ? body.phone : '',
      service: typeof body.service === 'string' ? body.service : '',
      city: typeof body.city === 'string' ? body.city : '',
      district: typeof body.district === 'string' ? body.district : '',
      projectType: typeof body.projectType === 'string' ? body.projectType : undefined,
      details: typeof body.details === 'string' ? body.details : undefined,
      privacyAccepted: body.privacyAccepted === true,
      honeypot: typeof body.honeypot === 'string' ? body.honeypot : '',
    });

    if (validation.botDetected) {
      res.status(400).json({ error: 'تعذر معالجة الطلب.' });
      return;
    }

    if (!validation.valid) {
      res.status(400).json({
        error: 'يرجى التحقق من الحقول المطلوبة وإدخال بيانات صحيحة.',
        fieldErrors: validation.errors,
      });
      return;
    }

    const headerKey = req.headers['idempotency-key'];
    const idempotencyKey =
      typeof headerKey === 'string'
        ? headerKey
        : typeof body.idempotencyKey === 'string'
          ? body.idempotencyKey
          : undefined;

    try {
      const result = createQuoteRequestWithIdempotency({
        idempotencyKey,
        fullName: validation.sanitized.fullName,
        phone: validation.sanitized.phone,
        service: validation.sanitized.service,
        city: validation.sanitized.city,
        district: validation.sanitized.district,
        projectType: validation.sanitized.projectType,
        details: validation.sanitized.details,
      });

      res.status(result.deduplicated ? 200 : 201).json({
        ok: true,
        requestNumber: result.requestNumber,
        deduplicated: result.deduplicated,
      });
    } catch {
      console.error('Quote request persistence error');
      res.status(500).json({
        error: 'حدث خطأ أثناء حفظ الطلب. يرجى المحاولة مرة أخرى.',
      });
    }
  });

  // Admin auth status
  app.get('/api/admin/auth-status', (_req, res) => {
    try {
      res.json(getAuthStatus());
    } catch {
      res.status(500).json({ error: 'تعذر التحقق من حالة الحساب الإداري.' });
    }
  });

  // One-time initial admin claim requires a private, high-entropy deployment secret.
  app.post('/api/admin/setup', (req, res) => {
    const rate = setupLimiter(getClientIp(req));
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'تم تجاوز محاولات إعداد المشرف. يرجى المحاولة لاحقاً.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const setupToken = typeof body.setupToken === 'string' ? body.setupToken : '';

    if (!process.env.ADMIN_SETUP_TOKEN || process.env.ADMIN_SETUP_TOKEN.trim().length < 32) {
      res.status(503).json({ error: 'إعداد المشرف الأول مغلق. يجب على مالك الموقع ضبط ADMIN_SETUP_TOKEN في إعدادات الاستضافة أولاً.' });
      return;
    }
    if (!verifyInitialAdminSetupToken(setupToken)) {
      res.status(403).json({ error: 'رمز تهيئة المشرف غير صحيح.' });
      return;
    }

    try {
      const admin = claimInitialAdmin(email, password);
      const token = signAdminToken(admin);
      res.status(201).json({ token, admin });
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      if (code === 'ADMIN_ALREADY_CONFIGURED') {
        res.status(409).json({ error: 'تم إعداد حساب المشرف مسبقاً.' });
        return;
      }
      if (code === 'INVALID_EMAIL') {
        res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
        return;
      }
      if (code === 'WEAK_PASSWORD') {
        res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.' });
        return;
      }
      res.status(500).json({ error: 'تعذر إنشاء حساب المشرف.' });
    }
  });

  // Admin login
  app.post('/api/admin/login', (req, res) => {
    const ip = getClientIp(req);
    const rate = loginLimiter(ip);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: 'تم تجاوز عدد محاولات الدخول المسموح بها. يرجى الانتظار والمحاولة لاحقاً.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const admin = authenticateAdmin(email, password);
    if (!admin) {
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
      return;
    }

    const token = signAdminToken(admin);
    res.json({ token, admin });
  });

  // Generic password recovery guidance (does not disclose account existence)
  app.post('/api/admin/forgot-password', (_req, res) => {
    res.json({
      ok: true,
      message:
        'في حال تطابق البريد الإلكتروني مع حساب المشرف المعتمد، يرجى التواصل مع مالك النظام أو تحديث متغير ADMIN_PASSCODE في إعدادات البيئة لاستعادة الوصول.',
    });
  });

  // Verify active admin session
  app.get('/api/admin/session', requireAdmin, (req: AdminRequest, res) => {
    res.json({
      admin: {
        email: req.admin!.email,
        role: req.admin!.role,
      },
    });
  });

  // Change password for DB-stored admin
  app.post('/api/admin/change-password', requireAdmin, (req: AdminRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    try {
      const updated = updateAdminPassword(req.admin!.sub, currentPassword, newPassword);
      if (!updated) {
        res.status(400).json({
          error: 'كلمة المرور الحالية غير صحيحة أو أن الحساب مدار عبر متغيرات البيئة.',
        });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      if (error instanceof Error && error.message === 'WEAK_PASSWORD') {
        res.status(400).json({ error: 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.' });
        return;
      }
      res.status(500).json({ error: 'تعذر تحديث كلمة المرور.' });
    }
  });

  // List paginated quote requests + KPIs
  app.get('/api/admin/requests', requireAdmin, (req: AdminRequest, res) => {
    const query = req.query;
    const result = queryAdminRequests({
      search: typeof query.search === 'string' ? query.search : undefined,
      status: typeof query.status === 'string' ? query.status : undefined,
      service: typeof query.service === 'string' ? query.service : undefined,
      dateFrom: typeof query.dateFrom === 'string' ? query.dateFrom : undefined,
      dateTo: typeof query.dateTo === 'string' ? query.dateTo : undefined,
      page: typeof query.page === 'string' ? Number(query.page) : 1,
      pageSize: typeof query.pageSize === 'string' ? Number(query.pageSize) : 10,
    });
    res.json(result);
  });

  // Get single request + activity log
  app.get('/api/admin/requests/:id', requireAdmin, (req: AdminRequest, res) => {
    const id = String(req.params.id ?? '');
    const data = getAdminRequestById(id);
    if (!data.request) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    res.json(data);
  });

  // Update status / admin notes
  app.patch('/api/admin/requests/:id', requireAdmin, (req: AdminRequest, res) => {
    const id = String(req.params.id ?? '');
    const body = (req.body ?? {}) as Record<string, unknown>;

    if (body.status !== undefined && !isValidStatus(body.status)) {
      res.status(400).json({ error: 'قيمة الحالة المختارة غير صالحة.' });
      return;
    }

    if (body.adminNotes !== undefined && body.adminNotes !== null && typeof body.adminNotes !== 'string') {
      res.status(400).json({ error: 'صيغة الملاحظات غير صالحة.' });
      return;
    }

    const updated = updateAdminRequest({
      id,
      actorEmail: req.admin!.email,
      status: isValidStatus(body.status) ? body.status : undefined,
      adminNotes: body.adminNotes as string | null | undefined,
    });

    if (!updated) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }

    res.json(updated);
  });

  // Safe CSV export (with formula injection prevention & UTF-8 BOM)
  app.get('/api/admin/export', requireAdmin, (req: AdminRequest, res) => {
    const query = req.query;
    const rows = listAllRequestsForExport({
      search: typeof query.search === 'string' ? query.search : undefined,
      status: typeof query.status === 'string' ? query.status : undefined,
      service: typeof query.service === 'string' ? query.service : undefined,
      dateFrom: typeof query.dateFrom === 'string' ? query.dateFrom : undefined,
      dateTo: typeof query.dateTo === 'string' ? query.dateTo : undefined,
    });

    const headers = [
      'رقم الطلب',
      'اسم العميل',
      'رقم الجوال',
      'الخدمة',
      'المدينة',
      'الحي / الموقع',
      'نوع المشروع',
      'الحالة',
      'تاريخ الطلب',
      'الملاحظات الإدارية',
    ];

    const csvLines = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((row) =>
        [
          row.request_number,
          row.full_name,
          row.phone,
          row.service,
          row.city,
          row.district,
          row.project_type ?? '',
          STATUS_LABELS[row.status] ?? row.status,
          row.created_at,
          row.admin_notes ?? '',
        ]
          .map(sanitizeCsvCell)
          .join(','),
      ),
    ];

    const csvContent = `\uFEFF${csvLines.join('\r\n')}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="mw-quote-requests-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    res.send(csvContent);
  });

  // JSON database backup export (Section 14)
  app.get('/api/admin/backup', requireAdmin, (_req: AdminRequest, res) => {
    const snapshot = createJsonBackupSnapshot();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="mw-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    );
    res.send(JSON.stringify(snapshot, null, 2));
  });

  // Update public site configuration (contact numbers, city, license, warranty terms)
  app.put('/api/admin/settings', requireAdmin, async (req: AdminRequest, res) => {
    try {
      const config = await writeCompanyContent(req.body ?? {});
      const { headOfficeAddress: _privateAddress, ...publicConfig } = config;
      res.json({ config: publicConfig });
    } catch (error) {
      if (error instanceof Error && error.message === 'GITHUB_CONTENT_TOKEN_MISSING') {
        res.status(503).json({ error: 'لم يتم ربط مفتاح حفظ المحتوى في إعدادات الاستضافة بعد.' });
        return;
      }
      if (error instanceof Error && error.message === 'GITHUB_CONTENT_CONFLICT') {
        res.status(409).json({ error: 'تغير الملف في GitHub بالتزامن. أعد تحميل الصفحة ثم حاول مجدداً.' });
        return;
      }
      console.error('Company content update failed');
      res.status(502).json({ error: 'تعذر حفظ بيانات المؤسسة في GitHub.' });
    }
  });

  // Static public folder assets (robots.txt, sitemap.xml, favicon.svg)
  const publicDir = path.resolve(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir, { index: false }));
  }

  return app;
}

async function startServer() {
  // Fail fast instead of issuing admin sessions signed with an ephemeral key.
  assertAuthEnvironment();
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MW General Contracting server listening on http://0.0.0.0:${port}`);
  });
}

// Start HTTP server only when executed directly (allows importing createApp in tests)
const isEntryPoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isEntryPoint) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
