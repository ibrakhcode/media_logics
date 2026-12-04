import { NextResponse } from 'next/server';
import { findPendingPayment, normalizeTzPhone } from '@/lib/payment-store';
import { confirmStoredPayment } from '@/lib/confirm-payment';
import { readOpsSettings } from '@/lib/ops-settings';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limited = rateLimit(`pay-cb:${clientIp(req)}`, 30, 60_000);
  if (limited) return limited;
  const ops = readOpsSettings();
  if (!ops.paymentCallbackSecret) {
    return NextResponse.json({ ok: false, error: 'Payment callback secret is not set in Settings.' }, { status: 503 });
  }
  const header = req.headers.get('x-logics-pay-secret') || req.headers.get('x-callback-secret') || '';
  const body = await req.json().catch(() => ({}));
  const secret = String(header || body.secret || body.api_key || '');
  if (secret !== ops.paymentCallbackSecret) {
    return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 });
  }
  const phone = normalizeTzPhone(String(body.phone || body.msisdn || body.customer_msisdn || ''));
  const amount = Number(body.amount || body.paid_amount || 0);
  const paid = String(body.status || body.result || 'paid').toLowerCase();
  if (!phone || !amount) return NextResponse.json({ ok: false, error: 'phone and amount are required.' }, { status: 400 });
  if (paid && !['paid', 'success', 'successful', 'completed', 'confirmed'].includes(paid)) {
    return NextResponse.json({ ok: false, error: 'Payment was not successful.' }, { status: 400 });
  }
  const pending = await findPendingPayment(phone, amount);
  if (!pending) return NextResponse.json({ ok: false, error: 'No pending payment for that phone.' }, { status: 404 });
  const result = await confirmStoredPayment(pending.id);
  return NextResponse.json({
    ok: true,
    voucherToken: result.item?.voucherToken || '',
    message: result.message,
    warning: result.warning,
  });
}
