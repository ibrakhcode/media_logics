import { generateToken } from '@/lib/token-generator';

export function parseTokenMeta(comment?: string) {
  if (!comment) return {} as any;
  try { return JSON.parse(comment); } catch { return { note: comment }; }
}

export function tokenStatus(u: any, activeUsers: Set<string>) {
  if (u.disabled === 'true' || u.disabled === 'yes') return 'DISABLED';
  const meta = parseTokenMeta(u.comment);
  const expires = meta.expiresAt ? Date.parse(String(meta.expiresAt)) : NaN;
  if (!Number.isNaN(expires) && Date.now() > expires) return 'EXPIRED';
  if (activeUsers.has(String(u.name))) return 'ACTIVE';
  const uptime = String(u.uptime || '0s');
  const bytesIn = Number(u['bytes-in'] || 0); const bytesOut = Number(u['bytes-out'] || 0);
  if (uptime !== '0s' || bytesIn > 0 || bytesOut > 0 || meta.firstLoginAt) return 'USED';
  return 'UNUSED';
}

export function makeTokenName(prefix: string|undefined, format: any) {
  if (!prefix) return generateToken('LOG', format);
  if (format === 'PIN6' || format === 'CODE6') return generateToken(prefix, format);
  const base = generateToken(prefix, format);
  return base.startsWith(prefix) ? base : `${prefix}-${base.replace(/^LOG-/, '')}`;
}
