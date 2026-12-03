import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { requireCsrf } from '@/lib/security/csrf';
import { addRouterCommand } from '@/lib/router-command-store';
import { readVouchers, updateStoredVoucher } from '@/lib/voucher-store';
import { removeSeenDevice } from '@/lib/device-store';
import { addBlockedSession } from '@/lib/blocked-store';
import { removeAllowedSession } from '@/lib/allowed-store';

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
  const vouchers = await readVouchers();
  const macKey = mac.toUpperCase();
  const toExpire = vouchers.filter(item =>
    (user && item.token.toUpperCase() === user.toUpperCase())
    || (item.usedMac && item.usedMac.toUpperCase() === macKey)
  );
  for (const voucher of toExpire) {
    if (voucher.status !== 'DISABLED') await updateStoredVoucher(voucher.id, { status: 'DISABLED' });
  }
  await removeAllowedSession(mac);
  await addBlockedSession(mac, user || toExpire[0]?.token || '');
  await addRouterCommand({ kind: 'disconnect', mac, ip: body.ip, user: user || toExpire[0]?.token || '' });
  try { await removeSeenDevice(mac); } catch {}
  return NextResponse.json({ ok: true, message: 'This device is kicked on the router and removed from internet on this list. The token stays on Vouchers as Expired.' });
}
