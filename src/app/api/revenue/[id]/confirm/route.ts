import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { confirmStoredPayment } from '@/lib/confirm-payment';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const { id } = await params;
  const result = await confirmStoredPayment(id);
  if (!result.item) return NextResponse.json({ ok: false, error: result.message }, { status: 404 });
  if (result.item.status === 'rejected') return NextResponse.json({ ok: false, error: result.message }, { status: 400 });
  return NextResponse.json({
    ok: true,
    data: result.item,
    warning: result.warning,
    message: result.message,
  });
}
