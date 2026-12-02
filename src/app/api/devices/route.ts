import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { readDeviceSnapshot } from '@/lib/device-store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const query = new URL(req.url).searchParams.get('q')?.trim().toLowerCase() || '';
  const snapshot = await readDeviceSnapshot();
  const age = snapshot.reportedAt ? Date.now() - new Date(snapshot.reportedAt).getTime() : Number.POSITIVE_INFINITY;
  let data = snapshot.devices.map(item => ({
    id: item.mac,
    name: item.name || 'Unknown',
    model: item.model || 'Unavailable',
    mac: item.mac,
    ip: item.ip || '-',
    status: 'Connected',
    package: item.packageName || 'none',
    internet: item.internet ? 'Yes' : 'No',
  }));
  if (query) {
    data = data.filter(item => [item.name, item.model, item.mac, item.ip, item.status, item.package, item.internet].join(' ').toLowerCase().includes(query));
  }
  const warning = !snapshot.reportedAt
    ? 'The router has not sent the device list yet.'
    : age > 120_000
      ? 'The last report is old. The router is not sending the device list.'
      : '';
  return NextResponse.json({
    ok: true,
    data,
    reportedAt: snapshot.reportedAt,
    warning,
    counts: {
      devices: snapshot.devices.length,
      internet: snapshot.devices.filter(item => item.internet).length,
      offline: snapshot.devices.filter(item => !item.internet).length,
    },
  });
}
