import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  REQUEST_STATUSES,
  type PublicSiteConfig,
  type QuoteRequestRecord,
  type RequestActivityRecord,
  type RequestStatus,
} from '../shared/contracting.ts';

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), '.data');
const DEFAULT_DB_PATH = path.join(DEFAULT_DATA_DIR, 'mw_contracting.sqlite');

let dbInstance: DatabaseSync | null = null;
let activeDbPath: string | null = null;

export function getDb(): DatabaseSync {
  const targetPath = process.env.MW_DB_PATH?.trim() || DEFAULT_DB_PATH;
  if (dbInstance && activeDbPath === targetPath) {
    return dbInstance;
  }
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  const statusListSql = REQUEST_STATUSES.map((s) => `'${s}'`).join(', ');

  db.exec(`
    CREATE TABLE IF NOT EXISTS quote_requests (
      id TEXT PRIMARY KEY,
      request_number TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      service TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      project_type TEXT,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN (${statusListSql})),
      admin_notes TEXT,
      source TEXT NOT NULL DEFAULT 'website',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_quote_requests_status ON quote_requests(status);
    CREATE INDEX IF NOT EXISTS idx_quote_requests_created_at ON quote_requests(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_quote_requests_request_number ON quote_requests(request_number);

    CREATE TABLE IF NOT EXISTS request_activity (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL,
      request_number TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      action_type TEXT NOT NULL,
      previous_status TEXT,
      new_status TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (request_id) REFERENCES quote_requests(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_request_activity_request_id ON request_activity(request_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS idempotency_keys (
      idempotency_key TEXT PRIMARY KEY,
      request_number TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_accounts (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin' CHECK (role = 'admin'),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      company_name TEXT NOT NULL,
      company_name_en TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      whatsapp TEXT NOT NULL DEFAULT '',
      official_email TEXT NOT NULL DEFAULT '',
      primary_city TEXT NOT NULL DEFAULT '',
      service_scope TEXT NOT NULL DEFAULT '',
      license_info TEXT NOT NULL DEFAULT '',
      warranty_policy TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO site_settings (
      id, company_name, company_name_en, phone, whatsapp, official_email,
      primary_city, service_scope, license_info, warranty_policy, updated_at
    ) VALUES (1, ?, ?, '', '', '', '', '', '', '', ?)`,
  ).run('مؤسسة إم دبليو للمقاولات العامة', 'MW General Contracting', now);

  seedDemoRequestsIfEmpty(db);

  dbInstance = db;
  activeDbPath = targetPath;
  return db;
}

function seedDemoRequestsIfEmpty(db: DatabaseSync): void {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM quote_requests').get() as { count: number };
  if (countRow.count > 0) {
    return;
  }

  const baseTime = Date.now();
  const samples: Array<{
    requestNumber: string;
    fullName: string;
    phone: string;
    service: string;
    city: string;
    district: string;
    projectType: string;
    details: string;
    status: RequestStatus;
    adminNotes: string | null;
    offsetHours: number;
  }> = [
    {
      requestNumber: 'MW-7F4A92C1',
      fullName: 'شركة الروابي للتطوير العقاري',
      phone: '+966500000101',
      service: 'المقاولات العامة والبناء المتكامل',
      city: 'الرياض',
      district: 'حي الملقا',
      projectType: 'تجاري',
      details: 'طلب تسعير لمشروع مبنى مكتبي بمساحة أرض 1200 متر مربع وفق المخططات المعتمدة.',
      status: 'new',
      adminNotes: null,
      offsetHours: 2,
    },
    {
      requestNumber: 'MW-3E8D14B6',
      fullName: 'مؤسسة المدار اللوجستية',
      phone: '+966500000102',
      service: 'الهياكل المعدنية والمستودعات',
      city: 'جدة',
      district: 'المنطقة الصناعية الثالثة',
      projectType: 'صناعي / مستودعات',
      details: 'إنشاء مستودع تخزين مبرد بمساحة 2400 متر مربع مع أعمال الأرضيات الإيبوكسية.',
      status: 'inspection_pending',
      adminNotes: 'تم تحديد موعد زيارة الموقع الأولية مع المهندس المشرف.',
      offsetHours: 26,
    },
    {
      requestNumber: 'MW-9C21E5A0',
      fullName: 'الأستاذ عبدالإله السبيعي',
      phone: '+966500000103',
      service: 'التشطيبات الداخلية والخارجية',
      city: 'الدمام',
      district: 'حي الشاطئ',
      projectType: 'سكني',
      details: 'تشطيب فيلا سكنية دورين وملحق، واجهات حجر وأعمال جبس وتكييف مخفي.',
      status: 'in_progress',
      adminNotes: 'تم اعتماد العرض الفني والمالي والبدء في مرحلة التأسيس.',
      offsetHours: 74,
    },
  ];

  const insertRequest = db.prepare(`
    INSERT INTO quote_requests (
      id, request_number, full_name, phone, service, city, district,
      project_type, details, status, admin_notes, source, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'website', ?, ?)
  `);

  const insertActivity = db.prepare(`
    INSERT INTO request_activity (
      id, request_id, request_number, actor_email, action_type,
      previous_status, new_status, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const item of samples) {
      const id = crypto.randomUUID();
      const createdAt = new Date(baseTime - item.offsetHours * 3600 * 1000).toISOString();
      insertRequest.run(
        id,
        item.requestNumber,
        item.fullName,
        item.phone,
        item.service,
        item.city,
        item.district,
        item.projectType,
        item.details,
        item.status,
        item.adminNotes,
        createdAt,
        createdAt,
      );
      insertActivity.run(
        crypto.randomUUID(),
        id,
        item.requestNumber,
        'system@website',
        'request_created',
        null,
        'new',
        'استلام الطلب عبر نموذج الموقع',
        createdAt,
      );
      if (item.status !== 'new') {
        insertActivity.run(
          crypto.randomUUID(),
          id,
          item.requestNumber,
          'admin@mwcontracting.sa',
          'status_updated',
          'new',
          item.status,
          item.adminNotes,
          new Date(baseTime - (item.offsetHours - 4) * 3600 * 1000).toISOString(),
        );
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function generateUniqueRequestNumber(db: DatabaseSync): string {
  for (let i = 0; i < 8; i++) {
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    const candidate = `MW-${code}`;
    const existing = db
      .prepare('SELECT 1 FROM quote_requests WHERE request_number = ?')
      .get(candidate);
    if (!existing) {
      return candidate;
    }
  }
  return `MW-${crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

export function getPublicSiteConfig(): PublicSiteConfig {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT company_name, company_name_en, phone, whatsapp, official_email,
              primary_city, service_scope, license_info, warranty_policy
       FROM site_settings WHERE id = 1`,
    )
    .get() as Record<string, string>;

  return {
    companyName: row?.company_name || 'مؤسسة إم دبليو للمقاولات العامة',
    companyNameEn: row?.company_name_en || 'MW General Contracting',
    phone: row?.phone || '',
    whatsapp: row?.whatsapp || '',
    officialEmail: row?.official_email || '',
    primaryCity: row?.primary_city || '',
    serviceScope: row?.service_scope || '',
    licenseInfo: row?.license_info || '',
    warrantyPolicy: row?.warranty_policy || '',
  };
}

export function updateSiteConfig(config: Partial<PublicSiteConfig>): PublicSiteConfig {
  const db = getDb();
  const current = getPublicSiteConfig();
  const next: PublicSiteConfig = {
    companyName: (config.companyName ?? current.companyName).trim().slice(0, 120) || current.companyName,
    companyNameEn: (config.companyNameEn ?? current.companyNameEn).trim().slice(0, 120) || current.companyNameEn,
    phone: (config.phone ?? current.phone).trim().slice(0, 30),
    whatsapp: (config.whatsapp ?? current.whatsapp).trim().slice(0, 30),
    officialEmail: (config.officialEmail ?? current.officialEmail).trim().slice(0, 120),
    primaryCity: (config.primaryCity ?? current.primaryCity).trim().slice(0, 80),
    serviceScope: (config.serviceScope ?? current.serviceScope).trim().slice(0, 200),
    licenseInfo: (config.licenseInfo ?? current.licenseInfo).trim().slice(0, 300),
    warrantyPolicy: (config.warrantyPolicy ?? current.warrantyPolicy).trim().slice(0, 2000),
  };

  db.prepare(
    `UPDATE site_settings
     SET company_name = ?, company_name_en = ?, phone = ?, whatsapp = ?,
         official_email = ?, primary_city = ?, service_scope = ?,
         license_info = ?, warranty_policy = ?, updated_at = ?
     WHERE id = 1`,
  ).run(
    next.companyName,
    next.companyNameEn,
    next.phone,
    next.whatsapp,
    next.officialEmail,
    next.primaryCity,
    next.serviceScope,
    next.licenseInfo,
    next.warrantyPolicy,
    new Date().toISOString(),
  );

  return next;
}

export function createQuoteRequestWithIdempotency(params: {
  idempotencyKey?: string;
  fullName: string;
  phone: string;
  service: string;
  city: string;
  district: string;
  projectType: string | null;
  details: string | null;
}): { requestNumber: string; deduplicated: boolean } {
  const db = getDb();
  const cleanKey = params.idempotencyKey?.trim().slice(0, 128) || '';

  db.exec('BEGIN IMMEDIATE');
  try {
    if (cleanKey) {
      const existingKey = db
        .prepare('SELECT request_number FROM idempotency_keys WHERE idempotency_key = ?')
        .get(cleanKey) as { request_number: string } | undefined;
      if (existingKey) {
        db.exec('COMMIT');
        return { requestNumber: existingKey.request_number, deduplicated: true };
      }
    }

    const id = crypto.randomUUID();
    const requestNumber = generateUniqueRequestNumber(db);
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO quote_requests (
        id, request_number, full_name, phone, service, city, district,
        project_type, details, status, admin_notes, source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', NULL, 'website', ?, ?)`,
    ).run(
      id,
      requestNumber,
      params.fullName,
      params.phone,
      params.service,
      params.city,
      params.district,
      params.projectType,
      params.details,
      now,
      now,
    );

    db.prepare(
      `INSERT INTO request_activity (
        id, request_id, request_number, actor_email, action_type,
        previous_status, new_status, notes, created_at
      ) VALUES (?, ?, ?, 'system@website', 'request_created', NULL, 'new', ?, ?)`,
    ).run(crypto.randomUUID(), id, requestNumber, 'تم إنشاء الطلب من الموقع العام', now);

    if (cleanKey) {
      db.prepare(
        'INSERT INTO idempotency_keys (idempotency_key, request_number, created_at) VALUES (?, ?, ?)',
      ).run(cleanKey, requestNumber, now);
    }

    db.exec('COMMIT');
    return { requestNumber, deduplicated: false };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export interface AdminQueryFilters {
  search?: string;
  status?: string;
  service?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export function queryAdminRequests(filters: AdminQueryFilters): {
  items: QuoteRequestRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  kpis: {
    total: number;
    newCount: number;
    followUpCount: number;
    inProgressCount: number;
    completedCount: number;
  };
} {
  const db = getDb();
  const pageSize = Math.min(Math.max(Number(filters.pageSize) || 10, 1), 50);
  const page = Math.max(Number(filters.page) || 1, 1);

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    conditions.push('(full_name LIKE ? OR phone LIKE ? OR request_number LIKE ?)');
    params.push(q, q, q);
  }

  if (filters.status && filters.status !== 'all') {
    conditions.push('status = ?');
    params.push(filters.status);
  }

  if (filters.service && filters.service !== 'all') {
    conditions.push('service = ?');
    params.push(filters.service);
  }

  if (filters.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)) {
    conditions.push('substr(created_at, 1, 10) >= ?');
    params.push(filters.dateFrom);
  }

  if (filters.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)) {
    conditions.push('substr(created_at, 1, 10) <= ?');
    params.push(filters.dateTo);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM quote_requests ${whereClause}`)
    .get(...params) as { count: number };

  const total = totalRow.count;
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * pageSize;

  const items = db
    .prepare(
      `SELECT id, request_number, full_name, phone, service, city, district,
              project_type, details, status, admin_notes, source, created_at, updated_at
       FROM quote_requests
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, offset) as unknown as QuoteRequestRecord[];

  const kpiRow = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS newCount,
        SUM(CASE WHEN status IN ('reviewed', 'contacted', 'inspection_pending', 'quotation_sent') THEN 1 ELSE 0 END) AS followUpCount,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS inProgressCount,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedCount
       FROM quote_requests`,
    )
    .get() as Record<string, number | null>;

  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages,
    kpis: {
      total: Number(kpiRow.total ?? 0),
      newCount: Number(kpiRow.newCount ?? 0),
      followUpCount: Number(kpiRow.followUpCount ?? 0),
      inProgressCount: Number(kpiRow.inProgressCount ?? 0),
      completedCount: Number(kpiRow.completedCount ?? 0),
    },
  };
}

export function getAdminRequestById(id: string): {
  request: QuoteRequestRecord | null;
  activity: RequestActivityRecord[];
} {
  const db = getDb();
  const request = db
    .prepare(
      `SELECT id, request_number, full_name, phone, service, city, district,
              project_type, details, status, admin_notes, source, created_at, updated_at
       FROM quote_requests WHERE id = ?`,
    )
    .get(id) as unknown as QuoteRequestRecord | undefined;

  if (!request) {
    return { request: null, activity: [] };
  }

  const activity = db
    .prepare(
      `SELECT id, request_id, request_number, actor_email, action_type,
              previous_status, new_status, notes, created_at
       FROM request_activity
       WHERE request_id = ?
       ORDER BY created_at DESC`,
    )
    .all(id) as unknown as RequestActivityRecord[];

  return { request, activity };
}

export function updateAdminRequest(params: {
  id: string;
  actorEmail: string;
  status?: RequestStatus;
  adminNotes?: string | null;
}): { request: QuoteRequestRecord; activity: RequestActivityRecord[] } | null {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM quote_requests WHERE id = ?')
    .get(params.id) as unknown as QuoteRequestRecord | undefined;

  if (!existing) {
    return null;
  }

  const nextStatus = params.status ?? existing.status;
  const nextNotes =
    params.adminNotes === undefined
      ? existing.admin_notes
      : params.adminNotes === null
        ? null
        : params.adminNotes.trim().slice(0, 4000) || null;
  const now = new Date().toISOString();

  const statusChanged = nextStatus !== existing.status;
  const notesChanged = (nextNotes ?? '') !== (existing.admin_notes ?? '');

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `UPDATE quote_requests
       SET status = ?, admin_notes = ?, updated_at = ?
       WHERE id = ?`,
    ).run(nextStatus, nextNotes, now, params.id);

    if (statusChanged) {
      db.prepare(
        `INSERT INTO request_activity (
          id, request_id, request_number, actor_email, action_type,
          previous_status, new_status, notes, created_at
        ) VALUES (?, ?, ?, ?, 'status_updated', ?, ?, ?, ?)`,
      ).run(
        crypto.randomUUID(),
        existing.id,
        existing.request_number,
        params.actorEmail,
        existing.status,
        nextStatus,
        notesChanged ? nextNotes : null,
        now,
      );
    } else if (notesChanged) {
      db.prepare(
        `INSERT INTO request_activity (
          id, request_id, request_number, actor_email, action_type,
          previous_status, new_status, notes, created_at
        ) VALUES (?, ?, ?, ?, 'notes_updated', ?, ?, ?, ?)`,
      ).run(
        crypto.randomUUID(),
        existing.id,
        existing.request_number,
        params.actorEmail,
        existing.status,
        existing.status,
        nextNotes,
        now,
      );
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return getAdminRequestById(params.id) as {
    request: QuoteRequestRecord;
    activity: RequestActivityRecord[];
  };
}

export function listAllRequestsForExport(filters: Omit<AdminQueryFilters, 'page' | 'pageSize'>): QuoteRequestRecord[] {
  const res = queryAdminRequests({ ...filters, page: 1, pageSize: 50 });
  // If more than 50, paginate cleanly inside export
  if (res.total <= 50) {
    return res.items;
  }
  const all: QuoteRequestRecord[] = [...res.items];
  for (let p = 2; p <= res.totalPages; p++) {
    const next = queryAdminRequests({ ...filters, page: p, pageSize: 50 });
    all.push(...next.items);
  }
  return all;
}

export function createJsonBackupSnapshot(): {
  exportedAt: string;
  schemaVersion: string;
  siteSettings: PublicSiteConfig;
  quoteRequests: QuoteRequestRecord[];
  requestActivity: RequestActivityRecord[];
} {
  const db = getDb();
  const quoteRequests = db
    .prepare('SELECT * FROM quote_requests ORDER BY created_at DESC')
    .all() as unknown as QuoteRequestRecord[];
  const requestActivity = db
    .prepare('SELECT * FROM request_activity ORDER BY created_at DESC')
    .all() as unknown as RequestActivityRecord[];

  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: '1.0',
    siteSettings: getPublicSiteConfig(),
    quoteRequests,
    requestActivity,
  };
}
