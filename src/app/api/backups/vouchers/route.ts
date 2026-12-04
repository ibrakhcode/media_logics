import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { readVouchers } from '@/lib/voucher-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (auth) return auth;
  const vouchers = await readVouchers();
  const lines = ['token,status,package,price,usedMac,usedAt,expiresAt,createdAt'];
  for (const item of vouchers) {
    lines.push([item.token, item.status, item.profile, item.price, item.usedMac || '', item.usedAt || '', item.expiresAt || '', item.createdAt || ''].map(value => `"${String(value).replace(/"/g, '""')}"`).join(','));
  }
  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="logics-vouchers-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
