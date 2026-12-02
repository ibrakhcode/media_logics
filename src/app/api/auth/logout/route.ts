import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, CSRF_COOKIE } from '@/lib/auth/session';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, '', { path: '/', maxAge: 0 });
  res.cookies.set(CSRF_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
