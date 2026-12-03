import { expiryHoursFor, findPackage } from '@/lib/packages';
import { updateStoredVoucher, type StoredVoucher } from '@/lib/voucher-store';

export function remainingMs(expiresAt?: string) {
  const at = expiresAt ? Date.parse(expiresAt) : NaN;
  if (!Number.isNaN(at)) return at - Date.now();
  return null;
}

export async function sessionExpiresAt(voucher: StoredVoucher, usedAt: string) {
  const pkg = voucher.packageId ? await findPackage(voucher.packageId) : null;
  if (!pkg) return voucher.expiresAt || '';
  return new Date(Date.parse(usedAt) + expiryHoursFor(pkg) * 3600000).toISOString();
}

export function allowInternetLines(mac: string, ip = '', user = '') {
  const macEsc = String(mac || '').replace(/-/g, ':').toUpperCase().replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const name = String(user || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const ipEsc = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(String(ip || '').trim()) ? String(ip).trim() : '';
  const addr = ipEsc ? ` address="${ipEsc}"` : '';
  const lines: string[] = [];
  if (!macEsc) return lines;
  if (name) {
    lines.push(`:do { /ip hotspot user enable [find name="${name}"] } on-error={}`);
    lines.push(`:do { /ip hotspot user set [find name="${name}"] disabled=no } on-error={}`);
    lines.push(`:do { /ip hotspot active login user="${name}" password="${name}" mac-address="${macEsc}" } on-error={}`);
  }
  lines.push(`:do { /ip hotspot cookie remove [find mac-address="${macEsc}"] } on-error={}`);
  lines.push(`:do { /ip hotspot ip-binding remove [find mac-address="${macEsc}"] } on-error={}`);
  lines.push(`:do { /ip hotspot ip-binding add mac-address="${macEsc}"${addr} type=bypassed disabled=no comment="LOGICS allow" } on-error={}`);
  lines.push(`:do { /ip hotspot host remove [find mac-address="${macEsc}"] } on-error={}`);
  return lines;
}

export function kickExpiredLines(token: string, mac = '') {
  const name = String(token || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const macEsc = String(mac || '').toUpperCase().replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const lines: string[] = [];
  if (name) {
    lines.push(`:do { /ip hotspot active remove [find user="${name}"] } on-error={}`);
    lines.push(`:do { /ip hotspot cookie remove [find user="${name}"] } on-error={}`);
    lines.push(`:do { /ip hotspot user disable [find name="${name}"] } on-error={}`);
    lines.push(`:do { /ip hotspot user remove [find name="${name}"] } on-error={}`);
  }
  if (macEsc) {
    lines.push(`:do { /ip hotspot active remove [find mac-address="${macEsc}"] } on-error={}`);
    lines.push(`:do { /ip hotspot cookie remove [find mac-address="${macEsc}"] } on-error={}`);
    lines.push(`:do { /ip hotspot ip-binding remove [find mac-address="${macEsc}"] } on-error={}`);
    lines.push(`:do { /ip hotspot host remove [find mac-address="${macEsc}"] } on-error={}`);
    lines.push(`:do { /queue simple remove [find comment="LOGICS speed ${macEsc}"] } on-error={}`);
  }
  return lines;
}

export async function expireUsedVouchers(vouchers: StoredVoucher[]) {
  const now = Date.now();
  const expired: StoredVoucher[] = [];
  for (const item of vouchers) {
    if (item.status !== 'USED') continue;
    const at = item.expiresAt ? Date.parse(item.expiresAt) : NaN;
    if (Number.isNaN(at) || now <= at) continue;
    const next = await updateStoredVoucher(item.id, { status: 'DISABLED' });
    expired.push(next || { ...item, status: 'DISABLED' });
  }
  return expired;
}
