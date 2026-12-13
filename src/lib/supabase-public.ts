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
