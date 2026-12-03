import { NextResponse } from 'next/server';
import { listHotspotUsers } from '@/lib/mikrotik/hotspot';
import { markVoucherUsed, readVouchers } from '@/lib/voucher-store';
import { touchSeenDevice } from '@/lib/device-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limited = rateLimit(`portal-validate:${clientIp(req)}`, 40, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => ({}));
  const token = String(body.token || '').trim();
  if (!token) return NextResponse.json({ ok: false, error: 'Token required' }, { status: 400 });
  const mac = String(body.mac || '');
  const ip = String(body.ip || '');

  async function seen(profile = '') {
    try { await markVoucherUsed(token, { mac, ip }); } catch {}
    try { await touchSeenDevice({ mac, ip, user: token, internet: true, packageName: profile || 'none' }); } catch {}
  }

  const local = (await readVouchers()).find(item => item.token.toUpperCase() === token.toUpperCase());
  if (local) {
    if (local.status === 'DISABLED') return NextResponse.json({ ok: false, error: 'Token disabled' });
    const expires = local.expiresAt ? Date.parse(local.expiresAt) : NaN;
    if (!Number.isNaN(expires) && Date.now() > expires) return NextResponse.json({ ok: false, error: 'Token expired' });
    await seen(local.profile);
    return NextResponse.json({
      ok: true,
      token: local.token,
      onRouter: local.status !== 'NOT_ON_ROUTER',
      profile: local.profile,
      note: 'Token is ready. MikroTik still has to accept the login.',
    });
  }

  try {
    const users = await listHotspotUsers();
    const user = users.find((item: any) => String(item.name).toUpperCase() === token.toUpperCase());
    if (!user) return NextResponse.json({ ok: false, error: 'Invalid token' });
    if (user.disabled === 'true' || user.disabled === 'yes') return NextResponse.json({ ok: false, error: 'Token disabled or expired' });
    await seen(String(user.profile || ''));
    return NextResponse.json({ ok: true, token: String(user.name), onRouter: true, profile: user.profile, note: 'Token exists on the router. MikroTik still grants or rejects access.' });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: 'This code is not in the voucher list, and the router did not answer.' }, { status: 503 });
  }
}
