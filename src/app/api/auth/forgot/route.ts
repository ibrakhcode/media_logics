import { NextResponse } from 'next/server';
import { z } from 'zod';
import { findAccount, updateAccountPassword } from '@/lib/accounts';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const schema = z.object({
  login: z.string().min(3),
  password: z.string().min(8).max(80),
  confirm: z.string().min(8).max(80),
});

export async function POST(req: Request) {
  const limited = rateLimit(`forgot:${clientIp(req)}`, 8, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Enter the account email or phone and a new password of at least 8 characters.' }, { status: 400 });
  if (parsed.data.password !== parsed.data.confirm) {
    return NextResponse.json({ ok: false, error: 'Password and confirm password do not match.' }, { status: 400 });
  }
  const account = await findAccount(parsed.data.login);
  if (!account) return NextResponse.json({ ok: false, error: 'No account on this server uses that email or phone.' }, { status: 404 });
  await updateAccountPassword(account.id, parsed.data.password);
  return NextResponse.json({ ok: true });
}
