import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { deviceHasInternet, readDeviceSnapshot } from '@/lib/device-store';
import { readVouchers } from '@/lib/voucher-store';
import { remainingMs } from '@/lib/expire-vouchers';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const query = new URL(req.url).searchParams.get('q')?.trim().toLowerCase() || '';
  const snapshot = await readDeviceSnapshot();
  const vouchers = await readVouchers();
  const age = snapshot.reportedAt ? Date.now() - new Date(snapshot.reportedAt).getTime() : Number.POSITIVE_INFINITY;
  const voucherFor = (item: { user?: string; mac?: string }) => vouchers.find(row =>
    (item.user && row.token.toUpperCase() === item.user.toUpperCase())
    || (item.mac && row.usedMac && row.usedMac.toUpperCase() === item.mac.toUpperCase())
  );
  let data = snapshot.devices.map(item => {
    const voucher = voucherFor(item);
    const online = deviceHasInternet(item, voucher);
    return {
      id: item.mac,
      name: item.name || 'Unknown',
      model: item.model || '-',
      mac: item.mac,
      ip: item.ip || '-',
      token: item.user || voucher?.token || '',
      package: item.packageName && item.packageName !== 'none' ? item.packageName : (voucher?.profile || ''),
      price: voucher?.price || 0,
      voucherStatus: voucher?.status || (online ? 'USED' : 'NO_TOKEN'),
      internet: online ? 'Yes' : 'No',
      usedAt: voucher?.usedAt || '',
      expiresAt: voucher?.expiresAt || '',
      remainingMs: remainingMs(voucher?.expiresAt),
      mbps: Number(item.mbps || 0),
      usedMb: Math.round((Number(item.bytesIn || 0) + Number(item.bytesOut || 0)) / 1024 / 1024),
      status: online ? 'Internet' : 'No internet',
    };
  });
  if (query) {
    data = data.filter(item => [item.name, item.model, item.mac, item.ip, item.token, item.package, item.status, item.internet].join(' ').toLowerCase().includes(query));
  }
  const warning = snapshot.devices.length
    ? ''
    : !snapshot.reportedAt
      ? 'No phone has opened the portal yet. Connect a phone to the Wi-Fi.'
      : age > 60_000
        ? 'No live phones in the last minute.'
        : '';
  return NextResponse.json({
    ok: true,
    data,
    reportedAt: snapshot.reportedAt,
    warning,
    counts: {
      devices: snapshot.devices.length,
      internet: snapshot.devices.filter(item => deviceHasInternet(item, voucherFor(item))).length,
      waiting: snapshot.devices.filter(item => !deviceHasInternet(item, voucherFor(item))).length,
      used: vouchers.filter(item => item.status === 'USED').length,
    },
  });
}
