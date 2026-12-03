import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { deviceHasInternet, readDeviceSnapshot } from '@/lib/device-store';
import { readVouchers } from '@/lib/voucher-store';
import { remainingMs } from '@/lib/expire-vouchers';
import { readPackages } from '@/lib/packages';
import { blockedMacSet, listBlockedSessions } from '@/lib/blocked-store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const query = new URL(req.url).searchParams.get('q')?.trim().toLowerCase() || '';
  const snapshot = await readDeviceSnapshot();
  const vouchers = await readVouchers();
  const packages = await readPackages();
  const blockedMacs = blockedMacSet(await listBlockedSessions());
  const age = snapshot.reportedAt ? Date.now() - new Date(snapshot.reportedAt).getTime() : Number.POSITIVE_INFINITY;
  const voucherFor = (item: { user?: string; mac?: string }) => vouchers.find(row =>
    (item.user && row.token.toUpperCase() === item.user.toUpperCase())
    || (item.mac && row.usedMac && row.usedMac.toUpperCase() === item.mac.toUpperCase())
  );
  const listed = new Set(snapshot.devices.map(item => String(item.mac || '').toUpperCase()));
  const extra = vouchers.filter(row => {
    if (row.status !== 'USED' || !row.usedMac) return false;
    if (blockedMacs.has(row.usedMac.toUpperCase())) return false;
    return !listed.has(row.usedMac.toUpperCase());
  }).map(row => ({
    mac: row.usedMac!.toUpperCase(),
    ip: row.usedIp || '',
    name: 'Used token',
    model: 'Unavailable',
    user: row.token,
    packageName: row.profile || 'none',
    internet: false,
  }));
  const rows = [...snapshot.devices, ...extra];
  let data = rows.map(item => {
    const voucher = voucherFor(item);
    const pkgName = item.packageName && item.packageName !== 'none' ? item.packageName : (voucher?.profile || '');
    const pkg = packages.find(row => (voucher?.packageId && row.id === voucher.packageId) || (pkgName && row.name === pkgName));
    const online = deviceHasInternet(item, voucher, blockedMacs);
    const liveMbps = Number(item.mbps || 0);
    const capMbps = Number(pkg?.speedMbps || 0);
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
      mbps: liveMbps,
      capMbps,
      remainMbps: capMbps ? Math.max(0, Number((capMbps - liveMbps).toFixed(2))) : 0,
      usedMb: Math.round((Number(item.bytesIn || 0) + Number(item.bytesOut || 0)) / 1024 / 1024),
      status: online ? 'Internet' : 'No internet',
    };
  });
  if (query) {
    data = data.filter(item => [item.name, item.model, item.mac, item.ip, item.token, item.package, item.status, item.internet].join(' ').toLowerCase().includes(query));
  }
  const warning = rows.length
    ? ''
    : !snapshot.reportedAt
      ? 'No device has joined this Wi-Fi yet.'
      : age > 60_000
        ? 'No live devices in the last minute.'
        : '';
  return NextResponse.json({
    ok: true,
    data,
    reportedAt: snapshot.reportedAt,
    warning,
    counts: {
      devices: rows.length,
      internet: rows.filter(item => deviceHasInternet(item, voucherFor(item), blockedMacs)).length,
      waiting: rows.filter(item => !deviceHasInternet(item, voucherFor(item), blockedMacs)).length,
      used: vouchers.filter(item => item.status === 'USED').length,
    },
  });
}
