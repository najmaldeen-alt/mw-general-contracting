import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_REPOSITORY = 'najmaldeen-alt/mw-general-contracting';
const CONTENT_PATH = 'content/company.json';

export interface CompanyContent {
  companyName: string;
  companyNameEn: string;
  phone: string;
  whatsapp: string;
  officialEmail: string;
  headOfficeAddress: string;
  primaryCity: string;
  serviceScope: string;
  licenseInfo: string;
  warrantyPolicy: string;
}

const DEFAULT_COMPANY: CompanyContent = {
  companyName: 'مؤسسة إم دبليو للمقاولات العامة',
  companyNameEn: 'MW General Contracting',
  phone: '',
  whatsapp: '',
  officialEmail: '',
  headOfficeAddress: '',
  primaryCity: '',
  serviceScope: '',
  licenseInfo: '',
  warrantyPolicy: '',
};

function repository(): string {
  return process.env.GITHUB_CONTENT_REPOSITORY?.trim() || DEFAULT_REPOSITORY;
}

function branch(): string {
  return process.env.GITHUB_CONTENT_BRANCH?.trim() || 'main';
}

function token(): string {
  return process.env.GH_CONTENT_TOKEN?.trim() || process.env.GITHUB_TOKEN?.trim() || '';
}

function normalizeCompany(value: unknown): CompanyContent {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const limits: Record<keyof CompanyContent, number> = {
    companyName: 120, companyNameEn: 120, phone: 30, whatsapp: 30,
    officialEmail: 120, headOfficeAddress: 240, primaryCity: 80,
    serviceScope: 200, licenseInfo: 300, warrantyPolicy: 2000,
  };
  const result = { ...DEFAULT_COMPANY };
  for (const key of Object.keys(limits) as Array<keyof CompanyContent>) {
    const raw = input[key];
    if (typeof raw === 'string') {
      result[key] = raw.trim().slice(0, limits[key]);
    }
  }
  if (!result.companyName) result.companyName = DEFAULT_COMPANY.companyName;
  if (!result.companyNameEn) result.companyNameEn = DEFAULT_COMPANY.companyNameEn;
  return result;
}

async function githubRequest(url: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = token();
  if (!accessToken) throw new Error('GITHUB_CONTENT_TOKEN_MISSING');
  return fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.headers || {}),
    },
  });
}

export async function readCompanyContent(): Promise<CompanyContent> {
  const localPath = path.resolve(process.cwd(), CONTENT_PATH);
  try {
    const response = await githubRequest(
      `https://api.github.com/repos/${repository()}/contents/${CONTENT_PATH}?ref=${encodeURIComponent(branch())}`,
    );
    if (!response.ok) throw new Error(`GITHUB_READ_FAILED_${response.status}`);
    const file = await response.json() as { content?: string; encoding?: string };
    if (file.encoding !== 'base64' || typeof file.content !== 'string') {
      throw new Error('GITHUB_CONTENT_INVALID');
    }
    return normalizeCompany(JSON.parse(Buffer.from(file.content.replace(/\\s/g, ''), 'base64').toString('utf8')));
  } catch (error) {
    if (error instanceof Error && error.message === 'GITHUB_CONTENT_TOKEN_MISSING' && fs.existsSync(localPath)) {
      return normalizeCompany(JSON.parse(fs.readFileSync(localPath, 'utf8')));
    }
    throw error;
  }
}

export async function writeCompanyContent(value: unknown): Promise<CompanyContent> {
  const accessToken = token();
  if (!accessToken) throw new Error('GITHUB_CONTENT_TOKEN_MISSING');
  const next = normalizeCompany(value);
  const url = `https://api.github.com/repos/${repository()}/contents/${CONTENT_PATH}`;
  const currentResponse = await githubRequest(`${url}?ref=${encodeURIComponent(branch())}`);
  if (!currentResponse.ok) throw new Error(`GITHUB_READ_FAILED_${currentResponse.status}`);
  const current = await currentResponse.json() as { sha?: string };
  if (!current.sha) throw new Error('GITHUB_FILE_SHA_MISSING');

  const updateResponse = await githubRequest(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Update company content from admin panel',
      content: Buffer.from(`${JSON.stringify(next, null, 2)}\\n`, 'utf8').toString('base64'),
      sha: current.sha,
      branch: branch(),
    }),
  });
  if (updateResponse.status === 409 || updateResponse.status === 422) {
    throw new Error('GITHUB_CONTENT_CONFLICT');
  }
  if (!updateResponse.ok) throw new Error(`GITHUB_WRITE_FAILED_${updateResponse.status}`);
  return next;
}
