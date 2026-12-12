import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getDb } from './db.ts';

// Ephemeral fallback signing key per server instance when SESSION_SECRET env var is unset
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (process.env.NODE_ENV === 'production') {
    if (!configured || Buffer.byteLength(configured, 'utf8') < 32) {
      throw new Error('SESSION_SECRET must be configured with at least 32 bytes in production.');
    }
    return configured;
  }
  return configured || EPHEMERAL_SECRET;
}

export function assertAuthEnvironment(): void {
  if (process.env.NODE_ENV === 'production') {
    getSigningSecret();
    const email = process.env.ADMIN_EMAIL?.trim() || '';
    const passcode = process.env.ADMIN_PASSCODE?.trim() || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || passcode.length < 16) {
      throw new Error('ADMIN_EMAIL and an ADMIN_PASSCODE of at least 16 characters must be configured in production.');
    }
  }
}

export function verifyInitialAdminSetupToken(token: string): boolean {
  const expected = process.env.ADMIN_SETUP_TOKEN?.trim() || '';
  if (expected.length < 32 || !token) return false;
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const suppliedBuffer = Buffer.from(token, 'utf8');
  return expectedBuffer.length === suppliedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, suppliedBuffer);
}

export interface AdminTokenPayload {
  sub: string;
  email: string;
  role: 'admin';
  iat: number;
  exp: number;
}

export interface AdminRequest extends Request {
  admin?: AdminTokenPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) {
    return false;
  }
  const actualBuf = Buffer.from(hexDigest, 'hex');
  const candidateBuf = crypto.scryptSync(password, salt, 64);
  if (actualBuf.length !== candidateBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, candidateBuf);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isEnvPasscodeConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

export function getAuthStatus(): { setupRequired: boolean; envConfigured: boolean } {
  if (isEnvPasscodeConfigured()) {
    return { setupRequired: false, envConfigured: true };
  }
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) AS count FROM admin_accounts').get() as { count: number };
  return {
    setupRequired: row.count === 0,
    envConfigured: false,
  };
}

export function claimInitialAdmin(emailRaw: string, password: string): { id: string; email: string } {
  if (isEnvPasscodeConfigured()) {
    throw new Error('ADMIN_ALREADY_CONFIGURED');
  }
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('INVALID_EMAIL');
  }
  if (password.length < 8 || password.length > 128) {
    throw new Error('WEAK_PASSWORD');
  }

  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const countRow = db.prepare('SELECT COUNT(*) AS count FROM admin_accounts').get() as { count: number };
    if (countRow.count > 0) {
      throw new Error('ADMIN_ALREADY_CONFIGURED');
    }
    const id = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO admin_accounts (id, email, password_hash, role, created_at)
       VALUES (?, ?, ?, 'admin', ?)`,
    ).run(id, email, passwordHash, now);
    db.exec('COMMIT');
    return { id, email };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function authenticateAdmin(emailRaw: string, password: string): { id: string; email: string } | null {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) {
    return null;
  }

  // Env passcode always overrides local claimed admin when configured
  if (isEnvPasscodeConfigured()) {
    const expectedEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@mwcontracting.sa').toLowerCase();
    const expectedPass = process.env.ADMIN_PASSCODE!.trim();
    if (timingSafeStringEqual(email, expectedEmail) && timingSafeStringEqual(password, expectedPass)) {
      return { id: 'env-admin', email: expectedEmail };
    }
    return null;
  }

  const db = getDb();
  const account = db
    .prepare('SELECT id, email, password_hash, role FROM admin_accounts WHERE email = ?')
    .get(email) as { id: string; email: string; password_hash: string; role: string } | undefined;

  if (!account || account.role !== 'admin') {
    return null;
  }
  if (!verifyPassword(password, account.password_hash)) {
    return null;
  }
  return { id: account.id, email: account.email };
}

export function updateAdminPassword(adminId: string, currentPassword: string, newPassword: string): boolean {
  if (isEnvPasscodeConfigured() || adminId === 'env-admin') {
    return false;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    throw new Error('WEAK_PASSWORD');
  }
  const db = getDb();
  const account = db
    .prepare('SELECT id, password_hash FROM admin_accounts WHERE id = ?')
    .get(adminId) as { id: string; password_hash: string } | undefined;

  if (!account || !verifyPassword(currentPassword, account.password_hash)) {
    return false;
  }
  const nextHash = hashPassword(newPassword);
  db.prepare('UPDATE admin_accounts SET password_hash = ? WHERE id = ?').run(nextHash, adminId);
  return true;
}

export function signAdminToken(admin: { id: string; email: string }): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload: AdminTokenPayload = {
    sub: admin.id,
    email: admin.email,
    role: 'admin',
    iat: nowSec,
    exp: nowSec + 2 * 60 * 60, // 2 hours
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signingInput = `${header}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${signature}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [header, encodedPayload, sig] = parts;
  if (!header || !encodedPayload || !sig) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${header}.${encodedPayload}`)
    .digest('base64url');

  if (!timingSafeStringEqual(sig, expectedSig)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (payload.role !== 'admin' || !payload.sub || !payload.email) {
      return null;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      return null;
    }

    // Verify admin identity still exists
    if (payload.sub === 'env-admin') {
      if (!isEnvPasscodeConfigured()) return null;
      return payload;
    }

    const db = getDb();
    const exists = db
      .prepare("SELECT 1 FROM admin_accounts WHERE id = ? AND email = ? AND role = 'admin'")
      .get(payload.sub, payload.email);
    if (!exists) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function requireAdmin(req: AdminRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'جلسة الدخول غير مصرح بها أو منتهية.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.' });
    return;
  }
  req.admin = payload;
  next();
}
