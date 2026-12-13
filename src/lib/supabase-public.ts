const SUPABASE_URL = 'https://gaxnwlokkuoregtabypo.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_g-uRNHb2l-R30ZhBsWypjg_XjUHDSep';

export type SiteDocuments = {
  company?: Record<string, unknown>;
  projects?: { projects?: unknown[] };
  advertisements?: { advertisements?: unknown[] };
};

async function readDocuments(): Promise<Record<string, unknown>> {
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/content_documents?select=document_key,payload&document_key=in.(company,projects,advertisements)`,
    { headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` } },
  );
  if (!response.ok) throw new Error(`SUPABASE_CONTENT_READ_${response.status}`);
  const rows = await response.json() as Array<{ document_key: string; payload: unknown }>;
  return Object.fromEntries(rows.map((row) => [row.document_key, row.payload]));
}

export async function readPublicCompanyConfig<T extends Record<string, unknown>>(defaults: T): Promise<T> {
  const docs = await readDocuments();
  const company = docs.company;
  if (!company || typeof company !== 'object' || Array.isArray(company)) return defaults;
  return { ...defaults, ...(company as Record<string, unknown>) } as T;
}

export async function readPublicSiteCollections(): Promise<{ projects: unknown[]; advertisements: unknown[] }> {
  const docs = await readDocuments();
  const projects = docs.projects as { projects?: unknown[] } | undefined;
  const advertisements = docs.advertisements as { advertisements?: unknown[] } | undefined;
  return {
    projects: Array.isArray(projects?.projects) ? projects.projects : [],
    advertisements: Array.isArray(advertisements?.advertisements) ? advertisements.advertisements : [],
  };
}

export function resolveSiteMediaUrl(value: string): string {
  if (!value.startsWith('/uploads/')) return value;
  const objectPath = value.replace(/^\/uploads\//, '');
  return `${SUPABASE_URL}/storage/v1/object/public/mw-site-media/${objectPath.split('/').map(encodeURIComponent).join('/')}`;
}

export async function signInAdmin(email: string, password: string): Promise<{ accessToken: string; email: string }> {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const session = await response.json() as { access_token?: string; user?: { email?: string }; msg?: string; error_description?: string };
  if (!response.ok || !session.access_token) throw new Error(session.msg || session.error_description || 'بيانات الدخول غير صحيحة.');
  const check = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_current_user_admin`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  });
  const isAdmin = check.ok ? await check.json() as boolean : false;
  if (!isAdmin) {
    await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${session.access_token}` },
    }).catch(() => undefined);
    throw new Error('هذا الحساب غير مضاف كمشرف للموقع. يجب اعتماد حسابه في قائمة المشرفين أولاً.');
  }
  return { accessToken: session.access_token, email: session.user?.email || email };
}

export async function signOutAdmin(accessToken: string): Promise<void> {
  await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
    method: 'POST',
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${accessToken}` },
  });
}

export async function saveSiteDocument(accessToken: string, documentKey: 'company' | 'projects' | 'advertisements', payload: unknown): Promise<void> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/content_documents?on_conflict=document_key`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({ document_key: documentKey, payload }),
  });
  if (!response.ok) throw new Error(`تعذر حفظ المحتوى في قاعدة البيانات (${response.status}).`);
}

export async function uploadSiteMedia(accessToken: string, folder: 'company' | 'projects' | 'advertisements', file: File, stem: string): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error('اختر صورة JPG أو PNG أو WEBP بحجم لا يتجاوز 5 ميجابايت.');
  }
  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
  const safeStem = stem.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'image';
  const objectPath = `${folder}/${safeStem}-${Date.now()}.${extension}`;
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/mw-site-media/${objectPath.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': file.type,
      'x-upsert': 'true',
    },
    body: file,
  });
  if (!response.ok) throw new Error(`تعذر رفع الصورة إلى مخزن الصور (${response.status}).`);
  return `${SUPABASE_URL}/storage/v1/object/public/mw-site-media/${objectPath.split('/').map(encodeURIComponent).join('/')}`;
}
