import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { addRouterCommand } from '@/lib/router-command-store';
import { findStoredVoucher, updateStoredVoucher } from '@/lib/voucher-store';
import { touchSeenDevice } from '@/lib/device-store';
import { addBlockedSession } from '@/lib/blocked-store';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const body = await req.json().catch(() => ({}));
  const mac = String(body.mac || '').trim();
  if (!mac) return NextResponse.json({ ok: false, error: 'MAC is required.' }, { status: 400 });
  const user = String(body.user || '').trim();
  if (user) {
    const voucher = await findStoredVoucher(user);
    if (voucher && voucher.status !== 'DISABLED') {
      await updateStoredVoucher(voucher.id, { status: 'DISABLED' });
    }
  }
  await addBlockedSession(mac, user);
  await addRouterCommand({ kind: 'disconnect', mac, ip: body.ip, user });
  try { await touchSeenDevice({ mac, ip: body.ip, clearSession: true, keepInternet: false }); } catch {}
  return NextResponse.json({ ok: true, message: 'Kick queued. Internet stops on the next 5s router pull. The token stays on the voucher list as Expired.' });
}
