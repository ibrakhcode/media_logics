import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { readVouchers } from '@/lib/voucher-store';
import { readPackages } from '@/lib/packages';
import { readDeviceSnapshot } from '@/lib/device-store';

export const dynamic = 'force-dynamic';

const TYPES = ['sessions', 'used', 'expired', 'unused', 'revenue', 'packages', 'devices'] as const;

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const url = new URL(req.url);
  const from = url.searchParams.get('from') || '';
  const to = url.searchParams.get('to') || '';
  const status = url.searchParams.get('status') || '';
  const packageId = url.searchParams.get('package') || '';
  const type = TYPES.includes(url.searchParams.get('type') as typeof TYPES[number])
    ? url.searchParams.get('type') as typeof TYPES[number]
    : 'sessions';
  const fromAt = from ? Date.parse(`${from}T00:00:00`) : NaN;
  const toAt = to ? Date.parse(`${to}T23:59:59`) : NaN;
  const packages = await readPackages();
  const vouchers = await readVouchers();
  const inRange = (at: number) => {
    if (Number.isFinite(fromAt) && at < fromAt) return false;
    if (Number.isFinite(toAt) && at > toAt) return false;
    return true;
  };

  let columns = ['token', 'package', 'duration', 'speedMbps', 'price', 'mac', 'status', 'usedAt', 'expiresAt'];
  let rows: Record<string, string | number>[] = [];

  if (type === 'devices') {
    const snapshot = await readDeviceSnapshot();
    columns = ['name', 'mac', 'ip', 'token', 'package', 'internet', 'mbps', 'usedMb'];
    rows = snapshot.devices.map(item => ({
      name: item.name,
      mac: item.mac,
      ip: item.ip,
      token: item.user || '',
      package: item.packageName || '',
      internet: item.internet ? 'Yes' : 'No',
      mbps: item.mbps || 0,
      usedMb: Math.round((Number(item.bytesIn || 0) + Number(item.bytesOut || 0)) / 1024 / 1024),
    }));
  } else if (type === 'packages' || type === 'revenue') {
    columns = ['package', 'duration', 'speedMbps', 'sold', 'tzs'];
    rows = packages.filter(item => !packageId || item.id === packageId).map(pkg => {
      const sold = vouchers.filter(item => {
        if (item.packageId !== pkg.id) return false;
        if (item.status !== 'USED' && item.status !== 'DISABLED') return false;
        const at = item.usedAt ? Date.parse(item.usedAt) : Date.parse(item.createdAt);
        return inRange(at);
      });
      return {
        package: pkg.name,
        duration: `${pkg.duration} ${pkg.durationUnit}`,
        speedMbps: pkg.speedMbps || 0,
        sold: sold.length,
        tzs: sold.reduce((sum, item) => sum + (Number(item.price) || 0), 0),
      };
    });
  } else {
    const wanted = type === 'used' ? 'USED' : type === 'expired' ? 'DISABLED' : type === 'unused' ? 'UNUSED' : '';
    rows = vouchers.filter(item => {
      if (type === 'unused') return item.status === 'UNUSED' || item.status === 'NOT_ON_ROUTER';
      if (item.status === 'NOT_ON_ROUTER' || item.status === 'UNUSED') return false;
      if (wanted && item.status !== wanted) return false;
      if (status && item.status !== status) return false;
      if (packageId && item.packageId !== packageId) return false;
      const at = item.usedAt ? Date.parse(item.usedAt) : Date.parse(item.createdAt);
      return inRange(at);
    }).map(item => {
      const pkg = packages.find(row => row.id === item.packageId);
      return {
        token: item.token,
        package: pkg?.name || item.profile,
        duration: pkg ? `${pkg.duration} ${pkg.durationUnit}` : '',
        speedMbps: pkg?.speedMbps || 0,
        price: item.price,
        mac: item.usedMac || '',
        status: item.status,
        usedAt: item.usedAt || '',
        expiresAt: item.expiresAt || '',
      };
    });
  }

  const sessionRows = rows.filter(item => item.status === 'USED' || item.status === 'DISABLED');
  return NextResponse.json({
    ok: true,
    type,
    columns,
    data: rows,
    counts: {
      sessions: type === 'devices' || type === 'packages' || type === 'revenue' ? rows.length : sessionRows.length || rows.length,
      used: vouchers.filter(item => item.status === 'USED').length,
      expired: vouchers.filter(item => item.status === 'DISABLED').length,
      tzs: rows.reduce((sum, item) => sum + (Number(item.price || item.tzs) || 0), 0),
      phones: new Set(rows.map(item => String(item.mac || '')).filter(Boolean)).size,
    },
    packages: packages.map(item => ({ id: item.id, name: item.name })),
  });
}
