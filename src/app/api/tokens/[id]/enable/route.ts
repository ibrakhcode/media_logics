import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { setHotspotUser } from '@/lib/mikrotik/hotspot';
import { findStoredVoucher, updateStoredVoucher } from '@/lib/voucher-store';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(); if (auth) return auth;
  const csrf = await requireCsrf(req); if (csrf) return csrf;
  const { id } = await ctx.params;
  const local = await findStoredVoucher(id);
  if (local) await updateStoredVoucher(local.id, { status: local.mikrotikId ? 'UNUSED' : 'NOT_ON_ROUTER' });
  if (!local?.mikrotikId && local) return NextResponse.json({ ok: true });
  try { await setHotspotUser({ '.id': local?.mikrotikId || id, disabled: 'no' }); return NextResponse.json({ ok: true }); }
  catch (error: any) {
    if (local) return NextResponse.json({ ok: true, warning: error?.message || 'Saved here. The router did not update.' });
    return NextResponse.json({ ok: false, error: error?.message || 'Enable failed' }, { status: 500 });
  }
}