import { NextResponse } from 'next/server';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';
import { markCommandsDone, pendingRouterCommands } from '@/lib/router-command-store';
import { allowInternetLines, expireUsedVouchers, kickExpiredLines } from '@/lib/expire-vouchers';
import { readVouchers } from '@/lib/voucher-store';
import { listBlockedSessions } from '@/lib/blocked-store';
import { allowedMacSet, listAllowedSessions } from '@/lib/allowed-store';
import { markVouchersOnRouter, unusedVoucherInstallLines } from '@/lib/voucher-pull';
import { hotspotClientsReportSource, routerHealthPingSource } from '@/lib/device-report-script';
import { config } from '@/lib/config';
import { isNightHours, readOpsSettings } from '@/lib/ops-settings';
import { limitWaitingHostsLines, routerMaintenanceLines, ssidToggleLines } from '@/lib/router-maintenance';
import { readPackages } from '@/lib/packages';
import { readLocalSettings } from '@/lib/local-settings';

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
  const allowed = await listAllowedSessions();
  const allowMacs = allowedMacSet(allowed);
  const fresh = all.filter(item => item.status === 'NOT_ON_ROUTER' || item.status === 'UNUSED');
  const origin = publicOrigin(req);
  const pingUrl = `${origin}/api/devices/ping/${expected}`;
  const lines = [
    ':log info "LOGICS_MEDIA device commands";',
    routerHealthPingSource(origin, pingUrl),
    ':do { /ip hotspot profile set [find name=logics-hs] login-by=http-chap,http-pap } on-error={}',
    ...routerMaintenanceLines(),
    ...limitWaitingHostsLines(readOpsSettings().portalWaitMax),
  ];
  const night = isNightHours();
  const nightPct = Math.max(10, Math.min(100, Number(readOpsSettings().nightSpeedPercent) || 50));
  for (const pkg of await readPackages()) {
    if (!pkg.speedMbps) continue;
    const mbps = night ? Math.max(1, Math.round(pkg.speedMbps * nightPct / 100)) : pkg.speedMbps;
    const name = esc(pkg.name);
    lines.push(`:do { /ip hotspot user profile set [find name="${name}"] rate-limit="${mbps}M/${mbps}M" } on-error={}`);
  }
  let reboot = false;
  for (const item of expired) {
    if (item.usedMac && allowMacs.has(item.usedMac.toUpperCase())) continue;
    lines.push(...kickExpiredLines(item.token, item.usedMac || ''));
  }
  for (const item of blocked) {
    if (item.mac && allowMacs.has(item.mac.toUpperCase())) continue;
    lines.push(...kickExpiredLines(item.user, item.mac));
  }
  for (const item of allowed) {
    if (item.user) {
      const voucher = all.find(row => row.token && row.token.toUpperCase() === item.user.toUpperCase());
      if (voucher) lines.push(...await unusedVoucherInstallLines([voucher]));
    }
    lines.push(...allowInternetLines(item.mac, item.ip, item.user));
  }
  for (const item of pending) {
    const mac = esc(item.mac);
    if (item.kind === 'disconnect') {
      lines.push(...kickExpiredLines(item.user || '', item.mac || mac));
    }
    if (item.kind === 'allow') {
      const user = esc(item.user || '');
      if (user) {
        const voucher = all.find(row => row.token && row.token.toUpperCase() === String(item.user).toUpperCase());
        if (voucher) lines.push(...await unusedVoucherInstallLines([voucher]));
      }
      lines.push(...allowInternetLines(item.mac, item.ip, item.user));
    }
    if (item.kind === 'ssid') {
      const wifi = (await readLocalSettings()).wifiName || '';
      lines.push(...ssidToggleLines(item.user === 'on', wifi));
    }
    if (item.kind === 'reboot') reboot = true;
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
  lines.push(hotspotClientsReportSource(origin));
  if (reboot) lines.push(':delay 2s; /system reboot');
  if (!pending.length && !expired.length && !blocked.length && !fresh.length && !reboot) lines.push(':put "logics-cmd-empty";');
  await markVouchersOnRouter(fresh);
  await markCommandsDone(pending.map(item => item.id));
  return new NextResponse(lines.join('\n') + '\n', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
