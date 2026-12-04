import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { isUuid, supabaseAdmin } from '@/lib/supabase/admin';

export type PaymentStatus = 'pending' | 'confirmed' | 'rejected';

export type StoredPayment = {
  id: string;
  phone: string;
  packageId: string;
  packageName: string;
  amount: number;
  status: PaymentStatus;
  voucherId?: string;
  voucherToken?: string;
  mac?: string;
  ip?: string;
  createdAt: string;
  confirmedAt?: string;
};

const filePath = path.join(process.cwd(), 'data', 'payments.json');
let memory: StoredPayment[] | null = null;

function readJson(): StoredPayment[] {
  if (memory) return memory;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    memory = Array.isArray(parsed) ? parsed : [];
  } catch {
    memory = [];
  }
  return memory;
}

function writeJson(items: StoredPayment[]) {
  memory = items;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2));
  } catch {
    return;
  }
}

function mapPayment(row: any): StoredPayment {
  return {
    id: row.id,
    phone: row.phone,
    packageId: row.package_id || '',
    packageName: row.package_name || '',
    amount: Number(row.amount) || 0,
    status: row.status,
    voucherId: row.voucher_id || undefined,
    voucherToken: row.voucher_token || undefined,
    mac: row.mac || undefined,
    ip: row.ip || undefined,
    createdAt: row.created_at,
    confirmedAt: row.confirmed_at || undefined,
  };
}

function paymentRow(item: StoredPayment) {
  return {
    id: isUuid(item.id) ? item.id : crypto.randomUUID(),
    phone: item.phone,
    package_id: isUuid(item.packageId) ? item.packageId : null,
    package_name: item.packageName,
    amount: item.amount,
    status: item.status,
    voucher_id: isUuid(item.voucherId) ? item.voucherId : null,
    voucher_token: item.voucherToken || null,
    mac: item.mac || null,
    ip: item.ip || null,
    created_at: item.createdAt,
    confirmed_at: item.confirmedAt || null,
  };
}

export function normalizeTzPhone(raw: string) {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('255') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `255${digits.slice(1)}`;
  if (digits.length === 9) return `255${digits}`;
  return '';
}

export async function readPayments(): Promise<StoredPayment[]> {
  const sb = supabaseAdmin();
  if (!sb) return readJson().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const { data, error } = await sb.from('payments').select('*').order('created_at', { ascending: false });
  if (error) return readJson().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return (data || []).map(mapPayment);
}

export async function createPayment(input: Omit<StoredPayment, 'id' | 'status' | 'createdAt'>): Promise<StoredPayment> {
  const item: StoredPayment = {
    ...input,
    id: crypto.randomUUID(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('payments').insert(paymentRow(item));
    if (error) throw new Error(error.message);
  }
  const list = readJson();
  list.push(item);
  writeJson(list);
  return item;
}

export async function findPayment(id: string) {
  return (await readPayments()).find(item => item.id === id) || null;
}

export async function findPendingPayment(phone: string, amount: number) {
  const list = await readPayments();
  return list.find(item => item.status === 'pending' && item.phone === phone && Number(item.amount) === Number(amount))
    || list.find(item => item.status === 'pending' && item.phone === phone)
    || null;
}

export async function updatePayment(id: string, patch: Partial<StoredPayment>) {
  const current = await findPayment(id);
  if (!current) return null;
  const next = { ...current, ...patch, id: current.id };
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('payments').update(paymentRow(next)).eq('id', current.id);
    if (error) throw new Error(error.message);
  }
  writeJson(readJson().map(item => item.id === id ? next : item));
  return next;
}
