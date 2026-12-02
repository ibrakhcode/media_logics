import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAccount } from '@/lib/accounts';
import { accountSessionToken, applyAuthCookies } from '@/lib/auth/session';
import { writeLocalSettings, readLocalSettings } from '@/lib/local-settings';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const schema = z.object({
  businessName: z.string().min(2).max(80),
  contactName: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(9).max(20),
  password: z.string().min(8).max(80),
  confirm: z.string().min(8).max(80),
});

export async function POST(req: Request) {
  const limited = rateLimit(`register:${clientIp(req)}`, 8, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Check the business name, email, phone, and password. Password must be at least 8 characters.' }, { status: 400 });
  if (parsed.data.password !== parsed.data.confirm) {
    return NextResponse.json({ ok: false, error: 'Password and confirm password do not match.' }, { status: 400 });
  }
  let account;
  try {
    account = await createAccount(parsed.data);
    const current = await readLocalSettings();
    await writeLocalSettings({
      ...current,
      businessName: account.businessName,
      branding: { ...current.branding, businessName: account.businessName },
    });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: error?.message || 'Could not create the account' }, { status: 400 });
  }
  return applyAuthCookies(NextResponse.json({ ok: true }), accountSessionToken(account), req);
}
