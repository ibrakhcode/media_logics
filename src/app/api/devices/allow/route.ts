import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { addRouterCommand } from '@/lib/router-command-store';
import { removeBlockedSession } from '@/lib/blocked-store';
import { issueVouchers } from '@/lib/issue-voucher';
import { markVoucherUsed } from '@/lib/voucher-store';
import { touchSeenDevice } from '@/lib/device-store';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth) return auth;
  const csrf = await requireCsrf(req);
  if (csrf) return csrf;
  const body = await req.json().catch(() => ({}));
  const mac = String(body.mac || '').trim();
  if (!mac) return NextResponse.json({ ok: false, error: 'MAC is required.' }, { status: 400 });
  let token = '';
  let warning = '';
  if (body.packageId) {
    try {
      const issued = await issueVouchers(String(body.packageId), 1, 'CODE6');
      const voucher = issued.data[0];
      token = voucher?.token || '';
      warning = issued.warning || '';
      if (token) await markVoucherUsed(token, { mac, ip: body.ip || '' });
    } catch (error: any) {
      return NextResponse.json({ ok: false, error: error?.message || 'Could not create a voucher for that package.' }, { status: 400 });
    }
  }
  await removeBlockedSession(mac);
  const user = token || String(body.user || '').trim();
  try { await touchSeenDevice({ mac, ip: body.ip, user, internet: true }); } catch {}
  await addRouterCommand({ kind: 'allow', mac, ip: body.ip, user });
  return NextResponse.json({
    ok: true,
    message: user
      ? `Access queued for this device. Code ${user}. Internet is granted on the next 5s router pull.`
      : 'Access queued. This device is on the list and will get internet on the next 5s router pull.',
    warning,
    token: user,
  });
}
