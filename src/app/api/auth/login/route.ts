import { NextResponse } from 'next/server';
import { accountSessionToken, applyAuthCookies, resolveLogin, sessionToken } from '@/lib/auth/session';
import { loginSchema } from '@/lib/validation/schemas';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export async function POST(req: Request) {
  const limited = rateLimit(`login:${clientIp(req)}`, 10, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid input' }, { status: 400 });
  const { username, password } = parsed.data;
  const match = await resolveLogin(username, password);
  if (!match) return NextResponse.json({ ok: false, error: 'Invalid email, phone, or password' }, { status: 401 });
  const token = match.kind === 'env' ? sessionToken() : accountSessionToken(match.account);
  return applyAuthCookies(NextResponse.json({ ok: true }), token, req);
}
