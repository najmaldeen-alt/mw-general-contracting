import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_REPOSITORY = 'najmaldeen-alt/mw-general-contracting';
const CONTENT_FILES = {
  company: 'content/company.json',
  projects: 'content/projects.json',
  advertisements: 'content/advertisements.json',
} as const;
type ContentKind = keyof typeof CONTENT_FILES;

export interface CompanyContent {
  companyName: string; companyNameEn: string; phone: string; whatsapp: string;
  officialEmail: string; headOfficeAddress: string; primaryCity: string;
  headOfficeLat: number | null; headOfficeLng: number | null; headOfficePlaceId: string;
  heroImage: string; aboutImage: string;
  serviceScope: string; licenseInfo: string; warrantyPolicy: string;
}
const DEFAULT_COMPANY: CompanyContent = {
  companyName: 'مؤسسة إم دبليو للمقاولات العامة', companyNameEn: 'MW General Contracting',
  phone: '', whatsapp: '', officialEmail: '', headOfficeAddress: '', primaryCity: '',
  headOfficeLat: null, headOfficeLng: null, headOfficePlaceId: '', heroImage: '', aboutImage: '',
  serviceScope: '', licenseInfo: '', warrantyPolicy: '',
};
function repository(): string { return process.env.GITHUB_CONTENT_REPOSITORY?.trim() || DEFAULT_REPOSITORY; }
function branch(): string { return process.env.GITHUB_CONTENT_BRANCH?.trim() || 'main'; }
function token(): string { return process.env.GH_CONTENT_TOKEN?.trim() || process.env.GITHUB_TOKEN?.trim() || ''; }

function normalizeCompany(value: unknown): CompanyContent {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const limits: Record<keyof CompanyContent, number> = {
    companyName:120, companyNameEn:120, phone:30, whatsapp:30, officialEmail:120,
    headOfficeAddress:240, primaryCity:80, headOfficeLat:0, headOfficeLng:0, headOfficePlaceId:200, heroImage:240, aboutImage:240, serviceScope:200, licenseInfo:300, warrantyPolicy:2000,
  };
  const result = { ...DEFAULT_COMPANY };
  for (const key of Object.keys(limits) as Array<keyof CompanyContent>) {
    if (key === 'headOfficeLat' || key === 'headOfficeLng') continue;
    if (typeof input[key] === 'string') result[key] = (input[key] as string).trim().slice(0, limits[key]);
  }
  const lat = input.headOfficeLat;
  const lng = input.headOfficeLng;
  result.headOfficeLat = typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90 ? lat : null;
  result.headOfficeLng = typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180 ? lng : null;
  if ((result.headOfficeLat === null) !== (result.headOfficeLng === null)) { result.headOfficeLat = null; result.headOfficeLng = null; }
  if (!result.companyName) result.companyName = DEFAULT_COMPANY.companyName;
  if (!result.companyNameEn) result.companyNameEn = DEFAULT_COMPANY.companyNameEn;
  return result;
}
async function githubRequest(url: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = token();
  if (!accessToken) throw new Error('GITHUB_CONTENT_TOKEN_MISSING');
  return fetch(url, { ...init, headers: {
    Accept:'application/vnd.github+json', Authorization:`Bearer ${accessToken}`,
    'X-GitHub-Api-Version':'2022-11-28', ...(init.headers || {}),
  }});
}
function apiUrl(filePath: string): string {
  return `https://api.github.com/repos/${repository()}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`;
}
async function readFile(filePath: string): Promise<{ value: unknown; sha: string }> {
  const response = await githubRequest(`${apiUrl(filePath)}?ref=${encodeURIComponent(branch())}`);
  if (!response.ok) throw new Error(`GITHUB_READ_FAILED_${response.status}`);
  const file = await response.json() as {content?:string;encoding?:string;sha?:string};
  if (file.encoding !== 'base64' || !file.content || !file.sha) throw new Error('GITHUB_CONTENT_INVALID');
  return { value: JSON.parse(Buffer.from(file.content.replace(/\s/g, ''),'base64').toString('utf8')), sha:file.sha };
}
async function writeFile(filePath: string, contentBase64: string, message: string): Promise<void> {
  const url = apiUrl(filePath);
  const currentResponse = await githubRequest(`${url}?ref=${encodeURIComponent(branch())}`);
  let sha: string | undefined;
  if (currentResponse.status !== 404) {
    if (!currentResponse.ok) throw new Error(`GITHUB_READ_FAILED_${currentResponse.status}`);
    const metadata = await currentResponse.json() as { sha?: string };
    if (!metadata.sha) throw new Error('GITHUB_FILE_SHA_MISSING');
    sha = metadata.sha;
  }
  const body: Record<string,string> = { message, content:contentBase64, branch:branch() };
  if (sha) body.sha = sha;
  const response = await githubRequest(url, { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
  if (response.status === 409 || response.status === 422) throw new Error('GITHUB_CONTENT_CONFLICT');
  if (!response.ok) throw new Error(`GITHUB_WRITE_FAILED_${response.status}`);
}
function validateCollection(kind: 'projects'|'advertisements', value: unknown): Record<string, unknown> {
  const key = kind;
  const items = value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;
  if (!Array.isArray(items) || items.length > 100) throw new Error('INVALID_CONTENT_COLLECTION');
  const clean = items.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('INVALID_CONTENT_ITEM');
    const row = item as Record<string, unknown>;
    const allowed = kind === 'projects'
      ? ['id','title','location','date','description','images']
      : ['id','title','description','image','startDate','endDate','active'];
    const result: Record<string, unknown> = {};
    for (const field of allowed) {
      const v = row[field];
      if (field === 'images' && kind === 'projects') {
        if (!Array.isArray(v) || v.length > 8 || !v.every(x => typeof x === 'string' && /^\/uploads\/projects\/[a-zA-Z0-9._-]+$/.test(x))) throw new Error('INVALID_IMAGE_PATH');
        result[field] = v;
      } else if (field === 'image' && kind === 'advertisements') {
        if (v === '') result[field] = '';
        else if (typeof v !== 'string' || !/^\/uploads\/advertisements\/[a-zA-Z0-9._-]+$/.test(v)) throw new Error('INVALID_IMAGE_PATH');
        else result[field] = v;
      } else if (field === 'active' && kind === 'advertisements') {
        result[field] = v === true;
      } else if (typeof v === 'string') result[field] = v.trim().slice(0, field === 'description' ? 3000 : 240);
    }
    if (typeof result.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(result.id)) throw new Error('INVALID_CONTENT_ID');
    if (typeof result.title !== 'string' || !result.title) throw new Error('INVALID_CONTENT_TITLE');
    return result;
  });
  return { [key]: clean };
}
export async function readCompanyContent(): Promise<CompanyContent> {
  const localPath = path.resolve(process.cwd(), CONTENT_FILES.company);
  try { return normalizeCompany((await readFile(CONTENT_FILES.company)).value); }
  catch (error) {
    if (error instanceof Error && error.message === 'GITHUB_CONTENT_TOKEN_MISSING' && fs.existsSync(localPath)) {
      return normalizeCompany(JSON.parse(fs.readFileSync(localPath,'utf8')));
    }
    throw error;
  }
}
export async function writeCompanyContent(value: unknown): Promise<CompanyContent> {
  const next = normalizeCompany(value);
  await writeFile(CONTENT_FILES.company, Buffer.from(JSON.stringify(next,null,2)+'\n').toString('base64'), 'Update company content from admin panel');
  return next;
}
export async function readSiteCollections(): Promise<{projects: unknown[]; advertisements: unknown[]}> {
  if (!token()) {
    const readLocal = (filePath: string, key: 'projects'|'advertisements') => {
      const fullPath = path.resolve(process.cwd(), filePath);
      if (!fs.existsSync(fullPath)) return [];
      const value = JSON.parse(fs.readFileSync(fullPath,'utf8')) as Record<string, unknown>;
      return Array.isArray(value[key]) ? value[key] as unknown[] : [];
    };
    return {
      projects: readLocal(CONTENT_FILES.projects,'projects'),
      advertisements: readLocal(CONTENT_FILES.advertisements,'advertisements'),
    };
  }
  const [projects, advertisements] = await Promise.all([readFile(CONTENT_FILES.projects),readFile(CONTENT_FILES.advertisements)]);
  return {
    projects: Array.isArray((projects.value as any)?.projects) ? (projects.value as any).projects : [],
    advertisements: Array.isArray((advertisements.value as any)?.advertisements) ? (advertisements.value as any).advertisements : [],
  };
}
export async function writeSiteCollection(kind: 'projects'|'advertisements', value: unknown): Promise<Record<string, unknown>> {
  const safe = validateCollection(kind,value);
  await writeFile(CONTENT_FILES[kind],Buffer.from(JSON.stringify(safe,null,2)+'\n').toString('base64'),`Update ${kind} from admin panel`);
  return safe;
}
export async function uploadSiteImage(kind: 'company'|'projects'|'advertisements', filename: string, mimeType: string, base64: string): Promise<string> {
  const mimeMap: Record<string,string> = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
  const extension = mimeMap[mimeType];
  if (!extension || !/^[a-zA-Z0-9_-]{1,60}$/.test(filename)) throw new Error('INVALID_IMAGE');
  const raw = base64.replace(/^data:[^;]+;base64,/,'');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) throw new Error('INVALID_IMAGE');
  const buffer = Buffer.from(raw,'base64');
  if (!buffer.length || buffer.length > 5*1024*1024) throw new Error('IMAGE_TOO_LARGE');
  const isJpeg = mimeType === 'image/jpeg' && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = mimeType === 'image/png' && buffer.length >= 8 && buffer.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
  const isWebp = mimeType === 'image/webp' && buffer.length >= 12 && buffer.toString('ascii',0,4) === 'RIFF' && buffer.toString('ascii',8,12) === 'WEBP';
  if (!isJpeg && !isPng && !isWebp) throw new Error('INVALID_IMAGE');
  const filePath = `public/uploads/${kind}/${filename}.${extension}`;
  await writeFile(filePath,buffer.toString('base64'),`Upload ${kind} image ${filename}.${extension}`);
  return `/uploads/${kind}/${filename}.${extension}`;
}


const IMAGE_MIME_BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** Read GitHub-hosted image bytes so a newly uploaded image is visible without a Render rebuild. */
export async function readUploadedSiteImage(kind: 'company' | 'projects' | 'advertisements', filename: string): Promise<{ buffer: Buffer; mimeType: string }> {
  if (!/^[a-zA-Z0-9_-]{1,60}\.(?:jpe?g|png|webp)$/i.test(filename)) throw new Error('INVALID_IMAGE_PATH');
  const extension = filename.split('.').pop()?.toLowerCase() || '';
  const mimeType = IMAGE_MIME_BY_EXTENSION[extension];
  if (!mimeType) throw new Error('INVALID_IMAGE_PATH');
  const filePath = `public/uploads/${kind}/${filename}`;
  const response = await githubRequest(`${apiUrl(filePath)}?ref=${encodeURIComponent(branch())}`);
  if (response.status === 404) throw new Error('IMAGE_NOT_FOUND');
  if (!response.ok) throw new Error(`GITHUB_IMAGE_READ_FAILED_${response.status}`);
  const file = await response.json() as { content?: string; encoding?: string; download_url?: string };
  let buffer: Buffer;
  if (file.encoding === 'base64' && file.content) {
    buffer = Buffer.from(file.content.replace(/\s/g, ''), 'base64');
  } else if (file.download_url) {
    // GitHub omits inline base64 for larger files; fetch its raw download URL instead.
    const rawResponse = await fetch(file.download_url);
    if (!rawResponse.ok) throw new Error('GITHUB_IMAGE_DOWNLOAD_FAILED');
    buffer = Buffer.from(await rawResponse.arrayBuffer());
  } else {
    throw new Error('GITHUB_IMAGE_INVALID');
  }
  if (!buffer.length || buffer.length > 5 * 1024 * 1024) throw new Error('GITHUB_IMAGE_INVALID');
  const validJpeg = mimeType === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const validPng = mimeType === 'image/png' && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const validWebp = mimeType === 'image/webp' && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  if (!validJpeg && !validPng && !validWebp) throw new Error('GITHUB_IMAGE_INVALID');
  return { buffer, mimeType };
}
