import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { readVouchers } from '@/lib/voucher-store';
import { readPackages } from '@/lib/packages';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const url = new URL(req.url);
  const from = url.searchParams.get('from') || '';
  const to = url.searchParams.get('to') || '';
  const status = url.searchParams.get('status') || '';
  const packageId = url.searchParams.get('package') || '';
  const fromAt = from ? Date.parse(`${from}T00:00:00`) : NaN;
  const toAt = to ? Date.parse(`${to}T23:59:59`) : NaN;
  const packages = await readPackages();
  const vouchers = await readVouchers();
  const rows = vouchers.filter(item => {
    if (item.status === 'NOT_ON_ROUTER' || item.status === 'UNUSED') return false;
    if (status && item.status !== status) return false;
    if (packageId && item.packageId !== packageId) return false;
    const at = item.usedAt ? Date.parse(item.usedAt) : Date.parse(item.createdAt);
    if (Number.isFinite(fromAt) && at < fromAt) return false;
    if (Number.isFinite(toAt) && at > toAt) return false;
    return true;
  }).map(item => {
    const pkg = packages.find(row => row.id === item.packageId);
    return {
      token: item.token,
      package: pkg?.name || item.profile,
      price: item.price,
      status: item.status,
      mac: item.usedMac || '',
      usedAt: item.usedAt || '',
      expiresAt: item.expiresAt || '',
      speedMbps: pkg?.speedMbps || null,
      duration: pkg ? `${pkg.duration} ${pkg.durationUnit}` : '',
    };
  });
  const tzs = rows.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  return NextResponse.json({
    ok: true,
    data: rows,
    counts: {
      sessions: rows.length,
      used: rows.filter(item => item.status === 'USED').length,
      expired: rows.filter(item => item.status === 'DISABLED').length,
      tzs,
      phones: new Set(rows.map(item => item.mac).filter(Boolean)).size,
    },
    packages: packages.map(item => ({ id: item.id, name: item.name })),
  });
}
