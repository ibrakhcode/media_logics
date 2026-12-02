import { NextResponse } from 'next/server';
import { listHotspotUsers } from '@/lib/mikrotik/hotspot';
import { readVouchers } from '@/lib/voucher-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limited = rateLimit(`portal-validate:${clientIp(req)}`, 20, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => ({}));
  const token = String(body.token || '').trim();
  if (!token) return NextResponse.json({ ok: false, error: 'Token required' }, { status: 400 });

  const local = (await readVouchers()).find(item => item.token.toUpperCase() === token.toUpperCase());
  if (local) {
    if (local.status === 'DISABLED') return NextResponse.json({ ok: false, error: 'Token disabled' });
    const expires = local.expiresAt ? Date.parse(local.expiresAt) : NaN;
    if (!Number.isNaN(expires) && Date.now() > expires) return NextResponse.json({ ok: false, error: 'Token expired' });
    return NextResponse.json({
      ok: true,
      onRouter: local.status !== 'NOT_ON_ROUTER',
      profile: local.profile,
      note: local.status === 'NOT_ON_ROUTER'
        ? 'This code is saved on this server and is not on the router yet.'
        : 'Token is ready. MikroTik still has to accept the login.',
    });
  }

  try {
    const users = await listHotspotUsers();
    const user = users.find((item: any) => String(item.name).toUpperCase() === token.toUpperCase());
    if (!user) return NextResponse.json({ ok: false, error: 'Invalid token' });
    if (user.disabled === 'true' || user.disabled === 'yes') return NextResponse.json({ ok: false, error: 'Token disabled or expired' });
    return NextResponse.json({ ok: true, onRouter: true, profile: user.profile, note: 'Token exists on the router. MikroTik still grants or rejects access.' });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: 'This code is not in the voucher list, and the router did not answer.' }, { status: 503 });
  }
}
