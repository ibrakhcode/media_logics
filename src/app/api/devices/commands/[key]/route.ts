import { NextResponse } from 'next/server';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';
import { markCommandsDone, pendingRouterCommands } from '@/lib/router-command-store';
import { expireUsedVouchers, kickExpiredLines } from '@/lib/expire-vouchers';
import { readVouchers } from '@/lib/voucher-store';
import { listBlockedSessions } from '@/lib/blocked-store';
import { markVouchersOnRouter, unusedVoucherInstallLines } from '@/lib/voucher-pull';

export const dynamic = 'force-dynamic';

function esc(value: string) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export async function GET(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const limited = rateLimit(`device-cmd:${clientIp(req)}`, 60, 60_000);
  if (limited) return limited;
  const expected = process.env.ROUTER_SYNC_KEY || '';
  const { key } = await ctx.params;
  if (!expected || key !== expected) {
    return new NextResponse('forbidden', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const pending = await pendingRouterCommands();
  const all = await readVouchers();
  const expired = await expireUsedVouchers(all);
  const blocked = await listBlockedSessions();
  const fresh = all.filter(item => item.status === 'NOT_ON_ROUTER');
  const lines = [
    ':log info "LOGICS_MEDIA device commands";',
    ':do { /ip hotspot profile set [find name=logics-hs] login-by=http-pap idle-timeout=30s keepalive-timeout=30s } on-error={}',
  ];
  for (const item of expired) {
    lines.push(...kickExpiredLines(item.token, item.usedMac || ''));
  }
  for (const item of blocked) {
    lines.push(...kickExpiredLines(item.user, item.mac));
  }
  for (const item of pending) {
    const mac = esc(item.mac);
    if (item.kind === 'disconnect') {
      lines.push(...kickExpiredLines(item.user || '', item.mac || mac));
    }
    if (item.kind === 'allow') {
      const ip = esc(item.ip || '');
      const addr = ip ? ` address="${ip}"` : '';
      lines.push(`:do { /ip hotspot ip-binding add mac-address="${mac}"${addr} type=bypassed comment="LOGICS allow" } on-error={ :do { /ip hotspot ip-binding set [find mac-address="${mac}"] type=bypassed } on-error={} }`);
    }
    if (item.kind === 'speed') {
      const raw = String(item.ip || '');
      const ip = esc(raw.split('|')[0] || '');
      const mbps = esc(raw.split('|')[1] || '5');
      const qname = `logics-${mac.replace(/:/g, '')}`;
      lines.push(`:do { /queue simple remove [find comment="LOGICS speed ${mac}"] } on-error={}`);
      if (ip) lines.push(`:do { /queue simple add name="${qname}" target=${ip} max-limit=${mbps}M/${mbps}M comment="LOGICS speed ${mac}" } on-error={ /queue simple set [find comment="LOGICS speed ${mac}"] max-limit=${mbps}M/${mbps}M };`);
    }
  }
  lines.push(...await unusedVoucherInstallLines(fresh));
  if (!pending.length && !expired.length && !blocked.length && !fresh.length) lines.push(':put "logics-cmd-empty";');
  await markVouchersOnRouter(fresh);
  await markCommandsDone(pending.map(item => item.id));
  return new NextResponse(lines.join('\n') + '\n', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
