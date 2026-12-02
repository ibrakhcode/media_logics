import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { findPayment, updatePayment } from '@/lib/payment-store';
import { issueVouchers } from '@/lib/issue-voucher';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const { id } = await params;
  const item = await findPayment(id);
  if (!item) return NextResponse.json({ ok: false, error: 'Payment was not found.' }, { status: 404 });
  if (item.status === 'confirmed' && item.voucherToken) {
    return NextResponse.json({ ok: true, data: item, message: 'Already confirmed.' });
  }
  if (item.status === 'rejected') return NextResponse.json({ ok: false, error: 'This payment was rejected.' }, { status: 400 });
  const issued = await issueVouchers(item.packageId, 1, 'CODE6');
  const voucher = issued.data[0];
  const next = await updatePayment(id, {
    status: 'confirmed',
    confirmedAt: new Date().toISOString(),
    voucherId: voucher?.id,
    voucherToken: voucher?.token,
  });
  return NextResponse.json({
    ok: true,
    data: next,
    warning: issued.warning || '',
    message: voucher ? `Payment received. Voucher ${voucher.token}.` : 'Payment confirmed.',
  });
}
