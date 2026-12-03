import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { addRouterCommand } from '@/lib/router-command-store';
import { removeBlockedSession } from '@/lib/blocked-store';
import { addAllowedSession } from '@/lib/allowed-store';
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
  const mac = String(body.mac || '').trim().replace(/-/g, ':').toUpperCase();
  if (!mac) return NextResponse.json({ ok: false, error: 'MAC is required.' }, { status: 400 });
  const rawIp = String(body.ip || '').trim();
  const ip = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(rawIp) ? rawIp : '';
  let token = '';
  let warning = '';
  if (body.packageId) {
    try {
      const issued = await issueVouchers(String(body.packageId), 1, 'CODE6');
      const voucher = issued.data[0];
      token = voucher?.token || '';
      warning = issued.warning || '';
      if (token) await markVoucherUsed(token, { mac, ip });
    } catch (error: any) {
      return NextResponse.json({ ok: false, error: error?.message || 'Could not create a voucher for that package.' }, { status: 400 });
    }
  }
  const user = token || String(body.user || '').trim();
  await removeBlockedSession(mac);
  await addAllowedSession(mac, user, ip);
  try { await touchSeenDevice({ mac, ip, user, internet: false, keepInternet: false }); } catch {}
  await addRouterCommand({ kind: 'allow', mac, ip, user });
  return NextResponse.json({
    ok: true,
    message: user
      ? `Allow sent to the router for ${user}. Internet shows Yes only after this device is actually online.`
      : 'Allow sent to the router. Internet shows Yes only after this device is actually online.',
    warning,
    token: user,
  });
}
