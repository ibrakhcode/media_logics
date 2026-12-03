import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { isUuid, supabaseAdmin } from '@/lib/supabase/admin';

export type StoredVoucher = {
  id: string;
  token: string;
  profile: string;
  packageId: string;
  price: number;
  status: 'NOT_ON_ROUTER' | 'UNUSED' | 'USED' | 'DISABLED';
  createdAt: string;
  expiresAt?: string;
  mikrotikId?: string;
  usedMac?: string;
  usedIp?: string;
  usedAt?: string;
};

const filePath = path.join(process.cwd(), 'data', 'vouchers.json');

function readVouchersJson(): StoredVoucher[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeVouchersJson(vouchers: StoredVoucher[]) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(vouchers, null, 2));
  } catch {
    return;
  }
}

function mapVoucher(row: any): StoredVoucher {
  return {
    id: row.id,
    token: row.token,
    profile: row.profile,
    packageId: row.package_id || '',
    price: Number(row.price) || 0,
    status: row.status,
    createdAt: row.created_at,
    expiresAt: row.expires_at || undefined,
    mikrotikId: row.mikrotik_id || undefined,
    usedMac: row.used_mac || undefined,
    usedIp: row.used_ip || undefined,
    usedAt: row.used_at || undefined,
  };
}

function voucherRow(item: StoredVoucher) {
  return {
    id: isUuid(item.id) ? item.id : crypto.randomUUID(),
    token: item.token,
    profile: item.profile,
    package_id: isUuid(item.packageId) ? item.packageId : null,
    price: item.price,
    status: item.status,
    mikrotik_id: item.mikrotikId || null,
    used_mac: item.usedMac || null,
    used_ip: item.usedIp || null,
    used_at: item.usedAt || null,
    expires_at: item.expiresAt || null,
    created_at: item.createdAt,
  };
}

export async function readVouchers(): Promise<StoredVoucher[]> {
  const sb = supabaseAdmin();
  if (!sb) return readVouchersJson();
  const { data, error } = await sb.from('vouchers').select('*').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map(mapVoucher);
}

export async function saveVoucherBatch(items: Omit<StoredVoucher, 'id' | 'status'>[]): Promise<StoredVoucher[]> {
  const saved = items.map(item => ({ ...item, id: crypto.randomUUID(), status: 'NOT_ON_ROUTER' as const }));
  const sb = supabaseAdmin();
  if (sb && saved.length) {
    const { error } = await sb.from('vouchers').insert(saved.map(voucherRow));
    if (error) throw new Error(error.message);
  }
  const vouchers = readVouchersJson();
  vouchers.push(...saved);
  writeVouchersJson(vouchers);
  return saved;
}

export async function markVoucherUsed(token: string, used: { mac?: string; ip?: string } = {}) {
  const name = token.trim();
  if (!name) return null;
  const vouchers = await readVouchers();
  const current = vouchers.find(item => item.token.toUpperCase() === name.toUpperCase());
  if (!current) return null;
  if (current.status === 'DISABLED') return current;
  if (current.status === 'USED' && current.usedAt) {
    const mac = used.mac || '';
    const ip = used.ip || '';
    if ((!current.usedMac && mac) || (!current.usedIp && ip)) {
      const next = { ...current, usedMac: current.usedMac || mac, usedIp: current.usedIp || ip };
      const sbUsed = supabaseAdmin();
      if (sbUsed) {
        const { error } = await sbUsed.from('vouchers').update({
          used_mac: next.usedMac || null,
          used_ip: next.usedIp || null,
        }).eq('id', current.id);
        if (error) throw new Error(error.message);
      }
      writeVouchersJson(readVouchersJson().map(item => item.id === current.id || item.token.toUpperCase() === name.toUpperCase() ? next : item));
      return next;
    }
    return current;
  }
  const usedAt = current.usedAt || new Date().toISOString();
  const { sessionExpiresAt } = await import('@/lib/expire-vouchers');
  const expiresAt = await sessionExpiresAt(current, usedAt);
  const next: StoredVoucher = {
    ...current,
    status: 'USED',
    usedMac: current.usedMac || used.mac || '',
    usedIp: current.usedIp || used.ip || '',
    usedAt,
    expiresAt: expiresAt || current.expiresAt,
  };
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('vouchers').update({
      status: next.status,
      used_mac: next.usedMac,
      used_ip: next.usedIp,
      used_at: next.usedAt,
      expires_at: next.expiresAt || null,
    }).eq('id', current.id);
    if (error) throw new Error(error.message);
  }
  writeVouchersJson(readVouchersJson().map(item => item.id === current.id || item.token.toUpperCase() === name.toUpperCase() ? next : item));
  return next;
}

export async function markActiveVouchers(sessions: { user?: string; address?: string; 'mac-address'?: string }[]) {
  for (const session of sessions || []) {
    const user = String(session?.user || '');
    if (!user) continue;
    await markVoucherUsed(user, { mac: String(session['mac-address'] || ''), ip: String(session.address || '') });
  }
}

export async function findStoredVoucher(id: string) {
  return (await readVouchers()).find(item => item.id === id || item.mikrotikId === id || item.token === id) || null;
}

export async function updateStoredVoucher(id: string, patch: Partial<StoredVoucher>) {
  const current = await findStoredVoucher(id);
  if (!current) return null;
  const next = { ...current, ...patch, id: current.id };
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('vouchers').update(voucherRow(next)).eq('id', current.id);
    if (error) throw new Error(error.message);
  }
  writeVouchersJson(readVouchersJson().map(item => item.id === current.id ? next : item));
  return next;
}

export async function deleteStoredVoucher(id: string) {
  const current = await findStoredVoucher(id);
  const sb = supabaseAdmin();
  if (sb && current) {
    const { error } = await sb.from('vouchers').delete().eq('id', current.id);
    if (error) throw new Error(error.message);
  }
  const list = readVouchersJson();
  const next = list.filter(item => item.id !== id && item.mikrotikId !== id);
  writeVouchersJson(next);
  return next.length !== list.length || Boolean(current);
}
