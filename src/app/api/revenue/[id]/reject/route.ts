import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { findPayment, updatePayment } from '@/lib/payment-store';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const { id } = await params;
  const item = await findPayment(id);
  if (!item) return NextResponse.json({ ok: false, error: 'Payment was not found.' }, { status: 404 });
  if (item.status === 'confirmed') return NextResponse.json({ ok: false, error: 'Already confirmed.' }, { status: 400 });
  const next = await updatePayment(id, { status: 'rejected' });
  return NextResponse.json({ ok: true, data: next, message: 'Payment rejected.' });
}
