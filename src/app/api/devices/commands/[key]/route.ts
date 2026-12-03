import { NextResponse } from 'next/server';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';
import { markCommandsDone, pendingRouterCommands } from '@/lib/router-command-store';
import { expireUsedVouchers, kickExpiredLines } from '@/lib/expire-vouchers';
import { readVouchers } from '@/lib/voucher-store';
import { listBlockedSessions } from '@/lib/blocked-store';
import { markVouchersOnRouter, unusedVoucherInstallLines } from '@/lib/voucher-pull';
import { hotspotClientsReportSource } from '@/lib/device-report-script';
import { config } from '@/lib/config';

export const dynamic = 'force-dynamic';

function esc(value: string) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function publicOrigin(req: Request) {
  const env = String(process.env.APP_URL || config.appUrl || '').replace(/\/$/, '');
  if (env && !/localhost|127\.0\.0\.1/i.test(env)) return env;
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  const proto = req.headers.get('x-forwarded-proto') || 'https';
  if (host && !/localhost|127\.0\.0\.1/i.test(host)) return `${proto}://${host}`;
  return env || new URL(req.url).origin;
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
      const rawIp = String(item.ip || '').trim();
      const ip = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(rawIp) ? esc(rawIp) : '';
      const addr = ip ? ` address="${ip}"` : '';
      const user = esc(item.user || '');
      if (user) {
        const voucher = all.find(row => row.token && row.token.toUpperCase() === String(item.user).toUpperCase());
        if (voucher) lines.push(...await unusedVoucherInstallLines([voucher]));
        else lines.push(`:do { /ip hotspot user add name="${user}" password="${user}" disabled=no } on-error={ :do { /ip hotspot user enable [find name="${user}"] } on-error={} }`);
        lines.push(`:do { /ip hotspot user enable [find name="${user}"] } on-error={}`);
        lines.push(`:do { /ip hotspot active login user="${user}" password="${user}" mac-address="${mac}"${addr} } on-error={}`);
      }
      lines.push(`:do { /ip hotspot ip-binding remove [find mac-address="${mac}"] } on-error={}`);
      lines.push(`:do { /ip hotspot ip-binding add mac-address="${mac}"${addr} type=bypassed comment="LOGICS allow" server=logics } on-error={ :do { /ip hotspot ip-binding add mac-address="${mac}"${addr} type=bypassed comment="LOGICS allow" } on-error={} }`);
      lines.push(`:do { /ip hotspot host set [find mac-address="${mac}"] bypassed=yes } on-error={}`);
      lines.push(`:do { /ip hotspot host set [find mac-address="${mac}"] authorized=yes } on-error={}`);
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
  lines.push(hotspotClientsReportSource(publicOrigin(req)));
  if (!pending.length && !expired.length && !blocked.length && !fresh.length) lines.push(':put "logics-cmd-empty";');
  await markVouchersOnRouter(fresh);
  await markCommandsDone(pending.map(item => item.id));
  return new NextResponse(lines.join('\n') + '\n', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
