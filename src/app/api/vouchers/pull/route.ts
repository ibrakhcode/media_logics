import { NextResponse } from 'next/server';
import { readVouchers, updateStoredVoucher } from '@/lib/voucher-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

function esc(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export async function GET(req: Request) {
  const limited = rateLimit(`voucher-pull:${clientIp(req)}`, 30, 60_000);
  if (limited) return limited;
  const key = new URL(req.url).searchParams.get('key') || '';
  const expected = process.env.ROUTER_SYNC_KEY || '';
  if (!expected || key !== expected) {
    return new NextResponse('forbidden', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }

  const now = Date.now();
  const vouchers = (await readVouchers()).filter(item => {
    if (item.status === 'DISABLED' || item.status === 'USED') return false;
    const expires = item.expiresAt ? Date.parse(item.expiresAt) : NaN;
    if (!Number.isNaN(expires) && now > expires) return false;
    return Boolean(item.token);
  });

  const profiles = Array.from(new Set(vouchers.map(item => item.profile || 'LOGICS_DEFAULT')));
  const lines = [
    ':log info "LOGICS_MEDIA voucher pull";',
    ...profiles.map(name => `:do { /ip hotspot user profile add name="${esc(name)}" shared-users=1; } on-error={};`),
    ...vouchers.map(item => {
      const name = esc(item.token);
      const profile = esc(item.profile || 'LOGICS_DEFAULT');
      return `:do { /ip hotspot user add name="${name}" password="${name}" profile="${profile}" disabled=no; } on-error={ /ip hotspot user set [find name="${name}"] password="${name}" profile="${profile}" disabled=no; };`;
    }),
  ];
  if (!vouchers.length) lines.push(':put "logics-vouchers-empty";');

  try {
    for (const item of vouchers) {
      if (item.status === 'NOT_ON_ROUTER') await updateStoredVoucher(item.id, { status: 'UNUSED' });
    }
  } catch {
    /* Supabase is enough on Vercel; local JSON may be read-only. */
  }

  return new NextResponse(lines.join('\n') + '\n', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
