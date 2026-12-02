import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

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

export function normalizeTzPhone(raw: string) {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('255') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `255${digits.slice(1)}`;
  if (digits.length === 9) return `255${digits}`;
  return '';
}

export async function readPayments(): Promise<StoredPayment[]> {
  return readJson().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function createPayment(input: Omit<StoredPayment, 'id' | 'status' | 'createdAt'>): Promise<StoredPayment> {
  const item: StoredPayment = {
    ...input,
    id: crypto.randomUUID(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  const list = readJson();
  list.push(item);
  writeJson(list);
  return item;
}

export async function findPayment(id: string) {
  return (await readPayments()).find(item => item.id === id) || null;
}

export async function updatePayment(id: string, patch: Partial<StoredPayment>) {
  const current = await findPayment(id);
  if (!current) return null;
  const next = { ...current, ...patch, id: current.id };
  writeJson(readJson().map(item => item.id === id ? next : item));
  return next;
}
