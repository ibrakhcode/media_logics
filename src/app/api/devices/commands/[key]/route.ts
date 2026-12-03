import { NextResponse } from 'next/server';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';
import { markCommandsDone, pendingRouterCommands } from '@/lib/router-command-store';
import { expireUsedVouchers, kickExpiredLines } from '@/lib/expire-vouchers';
import { readVouchers } from '@/lib/voucher-store';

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
  const expired = await expireUsedVouchers(await readVouchers());
  const lines = [':log info "LOGICS_MEDIA device commands";'];
  for (const item of expired) {
    lines.push(...kickExpiredLines(item.token, item.usedMac || ''));
  }
  for (const item of pending) {
    const mac = esc(item.mac);
    if (item.kind === 'disconnect') {
      lines.push(`:do { /ip hotspot active remove [find mac-address="${mac}"] } on-error={}`);
      lines.push(`:do { /ip hotspot cookie remove [find mac-address="${mac}"] } on-error={}`);
      lines.push(`:do { /ip hotspot ip-binding remove [find mac-address="${mac}" comment="LOGICS allow"] } on-error={}`);
      if (item.user) {
        lines.push(`:do { /ip hotspot active remove [find user="${esc(item.user)}"] } on-error={}`);
        lines.push(`:do { /ip hotspot user remove [find name="${esc(item.user)}"] } on-error={}`);
      }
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
  if (!pending.length && !expired.length) lines.push(':put "logics-cmd-empty";');
  await markCommandsDone(pending.map(item => item.id));
  return new NextResponse(lines.join('\n') + '\n', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
