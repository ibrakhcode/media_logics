import { NextResponse } from 'next/server';
import { deviceHasInternet, readDeviceSnapshot, touchSeenDevice } from '@/lib/device-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';
import { readOpsSettings } from '@/lib/ops-settings';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limited = rateLimit(`portal-presence:${clientIp(req)}`, 120, 60_000);
  if (limited) return limited;
  const body = await req.json().catch(() => ({}));
  const max = readOpsSettings().portalWaitMax;
  const snapshot = await readDeviceSnapshot();
  const waiting = snapshot.devices.filter(item => !deviceHasInternet(item)).length;
  const already = snapshot.devices.some(item => item.mac && String(body.mac || '').replace(/-/g, ':').toUpperCase() === item.mac.toUpperCase());
  if (!already && waiting >= max) {
    return NextResponse.json({ ok: false, error: 'Too many devices waiting on the portal. Try again shortly.' }, { status: 429 });
  }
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
