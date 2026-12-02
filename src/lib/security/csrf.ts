import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { CSRF_COOKIE } from '@/lib/auth/session';

export async function requireCsrf(req: Request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return null;
  const c = await cookies();
  const cookieToken = c.get(CSRF_COOKIE)?.value;
  const headerToken = req.headers.get('x-csrf-token') || '';
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return NextResponse.json({ ok: false, error: 'Invalid CSRF token' }, { status: 403 });
  }
  return null;
}
