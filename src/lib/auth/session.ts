import { randomBytes } from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { config } from '@/lib/config';
import { hmac, sha256Hex, timingSafeEqualHex } from '@/lib/security/crypto';
import { findAccount, passwordMatches, readAccounts, type LocalAccount } from '@/lib/accounts';
import { readLocalSettings } from '@/lib/local-settings';

export const ADMIN_COOKIE = 'lm_admin_session';
export const CSRF_COOKIE = 'lm_csrf';

export function sessionToken() {
  return hmac(`${config.admin.username}:${config.admin.passwordHash}`, config.admin.sessionSecret);
}

export function accountSessionToken(account: Pick<LocalAccount, 'id' | 'passwordHash'>) {
  return hmac(`acct:${account.id}:${account.passwordHash}`, config.admin.sessionSecret);
}

export async function currentSessionValue() {
  const c = await cookies();
  return c.get(ADMIN_COOKIE)?.value || '';
}

export async function isAdminAuthed() {
  const value = await currentSessionValue();
  if (!value) return false;
  if (value === sessionToken()) return true;
  return (await readAccounts()).some(account => value === accountSessionToken(account));
}

export async function getSessionProfile() {
  const value = await currentSessionValue();
  const saved = await readLocalSettings();
  if (value === sessionToken()) {
    return {
      businessName: saved.businessName || config.branding.businessName || config.admin.displayName,
      contactName: config.admin.displayName,
      role: config.admin.role,
    };
  }
  const account = (await readAccounts()).find(item => value === accountSessionToken(item));
  if (account) {
    return { businessName: account.businessName, contactName: account.contactName, role: 'Owner' };
  }
  return {
    businessName: saved.businessName || config.branding.businessName || config.admin.displayName,
    contactName: config.admin.displayName,
    role: config.admin.role,
  };
}

export async function requireAdmin() {
  if (!(await isAdminAuthed())) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  return null;
}

export function verifyAdminCredentials(username: string, password: string) {
  if (username !== config.admin.username) return false;
  return timingSafeEqualHex(sha256Hex(password), (config.admin.passwordHash || '').toLowerCase());
}

export async function resolveLogin(login: string, password: string): Promise<{ kind: 'env' } | { kind: 'account'; account: LocalAccount } | null> {
  if (verifyAdminCredentials(login.trim(), password)) return { kind: 'env' };
  const account = await findAccount(login);
  if (account && passwordMatches(account, password)) return { kind: 'account', account };
  return null;
}

export function applyAuthCookies(res: NextResponse, token: string, req: Request) {
  const secure = new URL(req.url).protocol === 'https:';
  res.cookies.set(ADMIN_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 60 * 60 * 12 });
  res.cookies.set(CSRF_COOKIE, randomBytes(16).toString('hex'), { httpOnly: false, sameSite: 'lax', secure, path: '/', maxAge: 60 * 60 * 12 });
  return res;
}

export async function getCsrfToken() {
  const c = await cookies();
  return c.get(CSRF_COOKIE)?.value || '';
}
