import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { readPayments } from '@/lib/payment-store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const status = new URL(req.url).searchParams.get('status') || 'all';
  const q = (new URL(req.url).searchParams.get('q') || '').trim().toLowerCase();
  const all = await readPayments();
  let data = all;
  if (status === 'pending' || status === 'confirmed' || status === 'rejected') {
    data = data.filter(item => item.status === status);
  }
  if (q) data = data.filter(item => [item.phone, item.packageName, item.voucherToken, item.status, String(item.amount)].join(' ').toLowerCase().includes(q));
  return NextResponse.json({
    ok: true,
    data,
    counts: {
      pending: all.filter(item => item.status === 'pending').length,
      confirmed: all.filter(item => item.status === 'confirmed').length,
      rejected: all.filter(item => item.status === 'rejected').length,
    },
  });
}
