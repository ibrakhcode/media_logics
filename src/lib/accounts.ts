import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { sha256Hex, timingSafeEqualHex } from '@/lib/security/crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';

export type LocalAccount = {
  id: string;
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  passwordHash: string;
  createdAt: string;
};

const filePath = path.join(process.cwd(), 'data', 'accounts.json');

function readAccountsJson(): LocalAccount[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccountsJson(accounts: LocalAccount[]) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(accounts, null, 2));
}

function mapAccount(row: any): LocalAccount {
  return {
    id: row.id,
    businessName: row.business_name,
    contactName: row.contact_name,
    email: row.email,
    phone: row.phone,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
  };
}

export async function readAccounts(): Promise<LocalAccount[]> {
  const sb = supabaseAdmin();
  if (!sb) return readAccountsJson();
  const { data, error } = await sb.from('accounts').select('*');
  if (error) throw new Error(error.message);
  return (data || []).map(mapAccount);
}

export function phoneDigits(value: string) {
  return value.replace(/\D/g, '');
}

export function samePhone(a: string, b: string) {
  const left = phoneDigits(a);
  const right = phoneDigits(b);
  if (!left || !right) return false;
  if (left === right) return true;
  const short = left.length <= right.length ? left : right;
  const long = left.length <= right.length ? right : left;
  return short.length >= 9 && long.endsWith(short);
}

export async function findAccount(login: string) {
  const needle = login.trim().toLowerCase();
  return (await readAccounts()).find(account => account.email.toLowerCase() === needle || samePhone(account.phone, login)) || null;
}

export function passwordMatches(account: LocalAccount, password: string) {
  return timingSafeEqualHex(sha256Hex(password), account.passwordHash);
}

export async function createAccount(input: Omit<LocalAccount, 'id' | 'passwordHash' | 'createdAt'> & { password: string }) {
  const accounts = await readAccounts();
  if (accounts.some(account => account.email.toLowerCase() === input.email.trim().toLowerCase())) {
    throw new Error('An account with this email already exists.');
  }
  if (accounts.some(account => samePhone(account.phone, input.phone))) {
    throw new Error('An account with this phone already exists.');
  }
  const item: LocalAccount = {
    id: crypto.randomUUID(),
    businessName: input.businessName.trim(),
    contactName: input.contactName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    passwordHash: sha256Hex(input.password),
    createdAt: new Date().toISOString(),
  };
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('accounts').insert({
      id: item.id,
      business_name: item.businessName,
      contact_name: item.contactName,
      email: item.email,
      phone: item.phone,
      password_hash: item.passwordHash,
      created_at: item.createdAt,
    });
    if (error) throw new Error(error.message);
  }
  const json = readAccountsJson();
  json.push(item);
  writeAccountsJson(json);
  return item;
}

export async function updateAccountPassword(id: string, password: string) {
  const accounts = await readAccounts();
  const current = accounts.find(account => account.id === id);
  if (!current) return null;
  const passwordHash = sha256Hex(password);
  const sb = supabaseAdmin();
  if (sb) {
    const { error } = await sb.from('accounts').update({ password_hash: passwordHash }).eq('id', id);
    if (error) throw new Error(error.message);
  }
  writeAccountsJson(readAccountsJson().map(account => account.id === id ? { ...account, passwordHash } : account));
  return { ...current, passwordHash };
}
