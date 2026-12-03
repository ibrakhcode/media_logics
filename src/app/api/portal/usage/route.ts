import { NextResponse } from 'next/server';
import { readDeviceSnapshot } from '@/lib/device-store';
import { readVouchers } from '@/lib/voucher-store';
import { remainingMs } from '@/lib/expire-vouchers';
import { findPackage } from '@/lib/packages';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const limited = rateLimit(`portal-usage:${clientIp(req)}`, 60, 60_000);
  if (limited) return limited;
  const url = new URL(req.url);
  const mac = (url.searchParams.get('mac') || '').toUpperCase();
  const user = (url.searchParams.get('user') || '').trim();
  if (!mac && !user) return NextResponse.json({ ok: false, error: 'mac or user required' }, { status: 400 });
  const snapshot = await readDeviceSnapshot();
  const vouchers = await readVouchers();
  const device = snapshot.devices.find(item =>
    (mac && item.mac.toUpperCase() === mac) || (user && item.user.toUpperCase() === user.toUpperCase())
  );
  const voucher = vouchers.find(row =>
    (user && row.token.toUpperCase() === user.toUpperCase())
    || (device?.user && row.token.toUpperCase() === device.user.toUpperCase())
    || (mac && row.usedMac && row.usedMac.toUpperCase() === mac)
  );
  const pkg = voucher?.packageId ? await findPackage(voucher.packageId) : null;
  const left = remainingMs(voucher?.expiresAt);
  const usedBytes = Number(device?.bytesIn || 0) + Number(device?.bytesOut || 0);
  return NextResponse.json({
    ok: true,
    data: {
      mac: device?.mac || mac,
      token: voucher?.token || user || '',
      package: pkg?.name || voucher?.profile || device?.packageName || '',
      speedMbps: pkg?.speedMbps || null,
      status: voucher?.status === 'DISABLED' || (left !== null && left <= 0) ? 'expired' : (voucher?.status || 'unknown'),
      remainingMs: left,
      expiresAt: voucher?.expiresAt || '',
      usedMb: Math.round(usedBytes / 1024 / 1024),
      liveMbps: Number(device?.mbps || 0),
      uptime: device?.uptime || '',
    },
  });
}
