import { NextResponse } from 'next/server';
import { readVouchers, updateStoredVoucher, type StoredVoucher } from '@/lib/voucher-store';
import { findPackage, readPackages, sessionTimeoutFor } from '@/lib/packages';
import { allowInternetLines, expireUsedVouchers, kickExpiredLines } from '@/lib/expire-vouchers';
import { listBlockedSessions } from '@/lib/blocked-store';
import { allowedMacSet, listAllowedSessions } from '@/lib/allowed-store';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';
import { routerMaintenanceLines } from '@/lib/router-maintenance';

function esc(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function profileLines(name: string, speedMbps: number | null | undefined, timeout: string, devices: number) {
  const rate = speedMbps ? ` rate-limit="${speedMbps}M/${speedMbps}M"` : '';
  const shared = devices > 0 ? ` shared-users=${devices}` : ' shared-users=1';
  const label = esc(name);
  return `:do { /ip hotspot user profile add name="${label}"${shared} session-timeout=${timeout}${rate}; } on-error={ /ip hotspot user profile set [find name="${label}"]${shared} session-timeout=${timeout}${rate}; };`;
}

export async function unusedVoucherInstallLines(unused: StoredVoucher[]) {
  const packages = await readPackages();
  const lines: string[] = [];
  const profileNames = Array.from(new Set(unused.map(item => item.profile || 'LOGICS_DEFAULT')));
  for (const name of profileNames) {
    const pkg = packages.find(item => item.name === name) || (unused.find(item => item.profile === name)?.packageId ? await findPackage(unused.find(item => item.profile === name)!.packageId) : null);
    const timeout = pkg ? sessionTimeoutFor(pkg) : '1d';
    lines.push(profileLines(name, pkg?.speedMbps, timeout, pkg?.devices || 1));
  }
  for (const item of unused) {
    if (!item.token) continue;
    const pkg = item.packageId ? await findPackage(item.packageId) : packages.find(row => row.name === item.profile);
    const name = esc(item.token);
    const profile = esc(item.profile || 'LOGICS_DEFAULT');
    const uptime = pkg ? sessionTimeoutFor(pkg) : '';
    const bytes = pkg?.dataGb ? ` limit-bytes-total=${Math.round(pkg.dataGb * 1024 * 1024 * 1024)}` : '';
    const limit = uptime ? ` limit-uptime=${uptime}` : '';
    lines.push(`:do { /ip hotspot user add name="${name}" password="${name}" profile="${profile}" disabled=no${limit}${bytes}; } on-error={ /ip hotspot user set [find name="${name}"] password="${name}" profile="${profile}" disabled=no${limit}${bytes}; };`);
  }
  return lines;
}

export async function markVouchersOnRouter(unused: StoredVoucher[]) {
  try {
    for (const item of unused) {
      if (item.status === 'NOT_ON_ROUTER') await updateStoredVoucher(item.id, { status: 'UNUSED' });
    }
  } catch {
    /* Vercel disk may be read-only. */
  }
}

export async function voucherPullResponse(req: Request, key: string) {
  const limited = rateLimit(`voucher-pull:${clientIp(req)}`, 30, 60_000);
  if (limited) return limited;
  const expected = process.env.ROUTER_SYNC_KEY || '';
  if (!expected || key !== expected) {
    return new NextResponse('forbidden', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }

  const all = await readVouchers();
  const expired = await expireUsedVouchers(all);
  const unused = all.filter(item => item.status === 'NOT_ON_ROUTER' || item.status === 'UNUSED');
  const blocked = await listBlockedSessions();
  const allowed = await listAllowedSessions();
  const allowMacs = allowedMacSet(allowed);
  const lines = [
    ':log info "LOGICS_MEDIA voucher pull";',
    ':do { /ip hotspot profile set [find name=logics-hs] login-by=http-chap,http-pap } on-error={}',
    ...routerMaintenanceLines(),
  ];

  for (const item of expired) {
    if (item.usedMac && allowMacs.has(item.usedMac.toUpperCase())) continue;
    lines.push(...kickExpiredLines(item.token, item.usedMac || ''));
  }
  for (const item of blocked) {
    if (item.mac && allowMacs.has(item.mac.toUpperCase())) continue;
    lines.push(...kickExpiredLines(item.user, item.mac));
  }
  for (const item of allowed) {
    lines.push(...allowInternetLines(item.mac, item.ip, item.user));
  }

  lines.push(...await unusedVoucherInstallLines(unused));

  if (!unused.length && !expired.length) lines.push(':put "logics-vouchers-empty";');

  await markVouchersOnRouter(unused);

  return new NextResponse(lines.join('\n') + '\n', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
