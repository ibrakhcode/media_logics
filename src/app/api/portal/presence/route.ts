import { NextResponse } from 'next/server';
import { touchSeenDevice } from '@/lib/device-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limited = rateLimit(`portal-presence:${clientIp(req)}`, 120, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => ({}));
  const saved = await touchSeenDevice({
    mac: body.mac,
    ip: body.ip,
    name: body.name,
    user: body.user,
    internet: false,
    keepInternet: true,
  });
  if (!saved) return NextResponse.json({ ok: false, error: 'mac required' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
