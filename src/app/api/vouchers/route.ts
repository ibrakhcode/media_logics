import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { issueVouchers } from '@/lib/issue-voucher';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const schema = z.object({
  packageId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
  format: z.enum(['CODE6', 'LOG-XXXX-XXXX', 'PIN6']),
});

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const limited = rateLimit(`voucher:${clientIp(req)}`, 30, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Choose a package and a quantity from 1 to 100.' }, { status: 400 });
  try {
    const issued = await issueVouchers(parsed.data.packageId, parsed.data.quantity, parsed.data.format);
    return NextResponse.json({ ok: true, data: issued.data, warning: issued.warning || undefined }, { status: 201 });
  } catch (error: any) {
    const message = error?.message || 'Could not create vouchers';
    const status = message === 'Package was not found.' ? 404 : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
