import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { readVouchers } from '@/lib/voucher-store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const query = new URL(req.url).searchParams.get('q')?.trim().toLowerCase() || '';
  const vouchers = await readVouchers();
  let data = vouchers.map(item => ({
    id: item.id,
    token: item.token,
    package: item.profile,
    price: item.price,
    status: item.status,
    mac: item.usedMac || '',
    ip: item.usedIp || '',
    usedAt: item.usedAt || '',
  }));
  if (query) {
    data = data.filter(item => [item.token, item.package, item.status, item.mac, item.ip].join(' ').toLowerCase().includes(query));
  }
  data.sort((a, b) => String(b.usedAt || '').localeCompare(String(a.usedAt || '')) || String(b.token).localeCompare(String(a.token)));
  return NextResponse.json({
    ok: true,
    data,
    counts: {
      vouchers: vouchers.length,
      used: vouchers.filter(item => item.status === 'USED').length,
      unused: vouchers.filter(item => item.status === 'UNUSED' || item.status === 'NOT_ON_ROUTER').length,
    },
  });
}
